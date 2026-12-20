"""
Tests for POST /api/assistant (farm assistant).

Run from the backend folder (needs backend/.env, like the app itself):
    .venv/Scripts/python.exe tests/test_assistant_api.py -v

Gemini is never called: a fake transport answers instead. No database access.
"""

import base64
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import httpx  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from pydantic import SecretStr  # noqa: E402

import assistant  # noqa: E402
import main  # noqa: E402
import spoken  # noqa: E402
from config import settings  # noqa: E402
from models import Farmer  # noqa: E402
from security import get_current_farmer  # noqa: E402

URL = "/api/assistant"
KEY = "test-key-not-real"
FACTS = "Paddy on 2.5 acres: fertilizer about 556 kg (urea 265 kg). Cost 2021-22 about Rs 72000."


def says(text):
    return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": text}]}}]})


class AssistantApi(unittest.TestCase):
    def setUp(self):
        self.saved = (main.assistant_service, settings.gemini_api_key)
        settings.gemini_api_key = SecretStr(KEY)
        assistant.assistant_limiter.clear()
        assistant.speech_limiter.clear()
        self.sent = []
        self.client = TestClient(main.app)
        main.app.dependency_overrides[get_current_farmer] = lambda: Farmer(farmer_id=1, full_name="Test Name", phone="9000000001")

    def tearDown(self):
        main.app.dependency_overrides.clear()
        main.assistant_service, settings.gemini_api_key = self.saved
        assistant.assistant_limiter.clear()
        assistant.speech_limiter.clear()

    def gemini(self, *answers):
        replies = iter(answers)

        def handle(request):
            self.sent.append(request)
            reply = next(replies)
            if isinstance(reply, Exception):
                raise reply
            return reply

        main.assistant_service = assistant.AssistantService(httpx.MockTransport(handle))

    def ask(self, **over):
        return self.client.post(URL, json={"question": "How much urea?", "facts": FACTS, **over})

    def test_login_required(self):
        main.app.dependency_overrides.clear()
        self.gemini()
        self.assertEqual(self.ask().status_code, 401)
        self.assertEqual(self.sent, [])

    def test_answer_and_what_is_sent(self):
        self.gemini(says("**About 265 kg** of urea."))
        r = self.ask(history=[{"role": "farmer", "text": "Hello"}, {"role": "assistant", "text": "Namaskara"}])
        self.assertEqual(r.json(), {"answer": "About 265 kg of urea.", "checked": True})
        self.assertEqual(r.headers["cache-control"], "no-store")
        request = self.sent[0]
        self.assertEqual(request.headers["x-goog-api-key"], KEY)
        self.assertNotIn(KEY, str(request.url))
        body = request.content.decode()
        self.assertNotIn("9000000001", body)
        self.assertNotIn("Test Name", body)
        self.assertEqual([c["role"] for c in json.loads(body)["contents"]], ["user", "model", "user"])

    def test_invented_amount_is_asked_again_then_replaced(self):
        self.gemini(says("Give 30 kg urea per acre."), says("Ask your Raitha Samparka Kendra."))
        self.assertEqual(self.ask().json(), {"answer": "Ask your Raitha Samparka Kendra.", "checked": True})
        self.gemini(says("Give 30 kg."), says("Then 20-25 kg."))
        self.assertEqual(self.ask(language="hi").json(), {"answer": assistant.SAFE_ANSWER["hi"], "checked": False})

    def test_check(self):
        bad = ["Spray chlorpyrifos", "कार्टाप डालें", "ಕಾರ್ಟಾಪ್ ಬಳಸಿ", "30 kg", "265 to 300 kg", "३० किलो यूरिया", "೩೦ ಕೆ.ಜಿ.", "₹500", "Rs. 900", "5 ml per litre", "10 ग्राम", "2 लीटर"]
        for text in bad:
            self.assertIsNotNone(assistant.problem_with(text, FACTS), text)
        good = ["About 265 kg", "556 किलो", "₹72,000", "72000 रुपये", "Irrigate 4 to 6 times", "Sow on 15 June 2027", "Call 1800-180-1551", "In 25 to 30 days"]
        for text in good:
            self.assertIsNone(assistant.problem_with(text, FACTS), text)

    def test_second_model_then_unavailable(self):
        self.gemini(httpx.Response(503), says("Namaskara"))
        self.assertEqual(self.ask().json()["answer"], "Namaskara")
        for broken in (httpx.Response(500), httpx.ReadTimeout("slow"), httpx.Response(200, json={"candidates": []}), httpx.Response(200, text="?")):
            self.gemini(broken, broken)
            r = self.ask()
            self.assertEqual((r.status_code, r.json()), (503, {"detail": assistant.UNAVAILABLE}))

    def test_no_key(self):
        settings.gemini_api_key = None
        self.gemini()
        self.assertEqual(self.ask().status_code, 503)
        self.assertEqual(self.sent, [])

    def test_bad_input(self):
        self.gemini()
        for over in ({"question": "  "}, {"question": "x" * 501}, {"language": "fr"}, {"facts": "x" * 9001}, {"extra": 1},
                     {"history": [{"role": "system", "text": "x"}]}, {"history": [{"role": "farmer", "text": "x"}] * 7}):
            self.assertEqual(self.ask(**over).status_code, 422, over)
        self.assertEqual(self.sent, [])

    def test_speech(self):
        def sound(data, mime):
            return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"inlineData": {"mimeType": mime, "data": base64.b64encode(data).decode()}}]}}]})

        def speak(**body):
            return self.client.post(URL + "/speech", json={"text": "ನಮಸ್ಕಾರ", **body})

        self.gemini(sound(b"RIFFxxxx", "audio/wav"))
        r = speak()
        self.assertEqual((r.status_code, r.headers["content-type"], r.content), (200, "audio/wav", b"RIFFxxxx"))
        self.assertNotIn(KEY, str(self.sent[-1].url))
        speak()
        self.assertEqual(len(self.sent), 1)  # the same answer is not made twice
        # Bare samples get a WAV header; a broken first model is skipped.
        self.gemini(httpx.Response(429), sound(b"\x00\x01" * 50, "audio/L16;codec=pcm;rate=24000"))
        self.assertEqual(speak().content[:4], b"RIFF")
        self.gemini(sound(b"abcd", "text/html"), sound(b"", "audio/wav"), httpx.Response(429))
        self.assertEqual((speak().status_code, speak(text="").status_code, speak(text="x" * 1201).status_code), (503, 422, 422))
        main.app.dependency_overrides.clear()
        self.assertEqual(speak().status_code, 401)

    def test_numbers_are_said_in_words(self):
        for text, words in {
            "265 किलो": "दो सौ पैंसठ किलो",
            "₹72,000 है": "बहत्तर हज़ार रुपये है",
            "15 जून 2027": "पंद्रह जून दो हज़ार सत्ताईस",
            "2.5 एकड़": "दो दशमलव पाँच एकड़",
            "25–30 दिन": "पच्चीस से तीस दिन",
            "2021-22 में": "दो हज़ार इक्कीस बाईस में",
            "1800-180-1551 पर": "एक आठ शून्य शून्य, एक आठ शून्य, एक पाँच पाँच एक पर",
            "२६५ किलो": "दो सौ पैंसठ किलो",
            "265 ಕೆಜಿ": "ಇನ್ನೂರ ಅರವತ್ತೈದು ಕೆಜಿ",
            "₹1,05,300 ಬೇಕು": "ಒಂದು ಲಕ್ಷದ ಐದು ಸಾವಿರದ ಮುನ್ನೂರು ರೂಪಾಯಿ ಬೇಕು",
            "28800 ರೂಪಾಯಿ": "ಇಪ್ಪತ್ತೆಂಟು ಸಾವಿರದ ಎಂಟುನೂರು ರೂಪಾಯಿ",
            "0 ಮಿಮೀ": "ಸೊನ್ನೆ ಮಿಮೀ",
            "Sow 265 kg": "Sow 265 kg",
        }.items():
            self.assertEqual(spoken.spoken(text), words)
        for table in (spoken.HINDI, spoken.KANNADA):
            self.assertEqual((len(table), len(set(table))), (100, 100))
        for say in (spoken._hindi, spoken._kannada):  # no two amounts sound the same
            self.assertEqual(len({say(n) for n in range(120_000)}), 120_000)

    def test_limits(self):
        limiter = assistant.AssistantLimiter(per_farmer=2, per_day=3)
        self.assertEqual([limiter.take(1), limiter.take(1)], [None, None])
        self.assertGreater(limiter.take(1), 0)
        self.assertIsNone(limiter.take(2))
        self.assertGreater(limiter.take(3), 0)  # everyone together
        self.gemini(*[says("Ok")] * 20)
        self.assertEqual({self.ask().status_code for _ in range(20)}, {200})
        self.assertEqual(self.ask().status_code, 429)


if __name__ == "__main__":
    unittest.main()
