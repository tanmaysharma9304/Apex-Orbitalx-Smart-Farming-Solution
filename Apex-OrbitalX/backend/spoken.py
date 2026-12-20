"""
Numbers as Hindi and Kannada words, for text that is read aloud.

Given digits, a voice model once said "250" for "265 kg" of urea. Given the
number in words it was right every time, so the words are made here, in code.
"""

import re

HINDI = (
    "शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस "
    "बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस "
    "चालीस इकतालीस बयालीस तैंतालीस चौवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ "
    "साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी "
    "अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे"
).split()

_KN_TENS = "ಇಪ್ಪತ್ತ ಮೂವತ್ತ ನಲವತ್ತ ಐವತ್ತ ಅರವತ್ತ ಎಪ್ಪತ್ತ ಎಂಬತ್ತ ತೊಂಬತ್ತ".split()
_KN_ENDS = "ು ೊಂದು ೆರಡು ಮೂರು ನಾಲ್ಕು ೈದು ಾರು ೇಳು ೆಂಟು ೊಂಬತ್ತು".split()
KANNADA = (
    "ಸೊನ್ನೆ ಒಂದು ಎರಡು ಮೂರು ನಾಲ್ಕು ಐದು ಆರು ಏಳು ಎಂಟು ಒಂಬತ್ತು ಹತ್ತು ಹನ್ನೊಂದು ಹನ್ನೆರಡು ಹದಿಮೂರು ಹದಿನಾಲ್ಕು ಹದಿನೈದು ಹದಿನಾರು ಹದಿನೇಳು ಹದಿನೆಂಟು ಹತ್ತೊಂಬತ್ತು"
).split() + [ten + end for ten in _KN_TENS for end in _KN_ENDS]
# Without the last vowel sign: ನೂರ + ಐದು
_KN_HUNDREDS = "ನೂರ ಇನ್ನೂರ ಮುನ್ನೂರ ನಾನೂರ ಐನೂರ ಆರುನೂರ ಏಳುನೂರ ಎಂಟುನೂರ ಒಂಬೈನೂರ".split()

TOO_BIG = 10_000_000


def _hindi(n: int) -> str:
    words = []
    for size, name in ((100_000, "लाख"), (1000, "हज़ार"), (100, "सौ")):
        if n >= size:
            words += [HINDI[n // size], name]
            n %= size
    if n or not words:
        words.append(HINDI[n])
    return " ".join(words)


def _kannada(n: int) -> str:
    words = []
    for size, name in ((100_000, "ಲಕ್ಷ"), (1000, "ಸಾವಿರ")):
        if n >= size:
            count, n = divmod(n, size)
            words += [KANNADA[count], name + ("ದ" if n else "")]
    if n >= 100:
        count, n = divmod(n, 100)
        words.append(_KN_HUNDREDS[count - 1] + ("" if n else "ು"))
    if n or not words:
        words.append(KANNADA[n])
    return " ".join(words)


LANGUAGES = {
    "hi": {"whole": _hindi, "digits": HINDI, "point": "दशमलव", "to": "से", "rupees": "रुपये"},
    "kn": {"whole": _kannada, "digits": KANNADA, "point": "ಪಾಯಿಂಟ್", "to": "ರಿಂದ", "rupees": "ರೂಪಾಯಿ"},
}
_NATIVE = str.maketrans("०१२३४५६७८९೦೧೨೩೪೫೬೭೮೯", "0123456789" * 2)
_NUMBER = r"\d+(?:,\d+)*(?:\.\d+)?"


def spoken(text: str) -> str:
    """Hindi or Kannada text with its numbers in words. Other text is unchanged."""
    if re.search(r"[\u0C80-\u0CFF]", text):
        lang = LANGUAGES["kn"]
    elif re.search(r"[\u0900-\u097F]", text):
        lang = LANGUAGES["hi"]
    else:
        return text

    def one_by_one(digits: str) -> str:
        return " ".join(lang["digits"][int(d)] for d in digits if d.isdigit())

    def number(match: re.Match) -> str:
        whole, _, part = match[0].replace(",", "").partition(".")
        if int(whole) >= TOO_BIG:
            return one_by_one(whole)
        return lang["whole"](int(whole)) + (f" {lang['point']} {one_by_one(part)}" if part else "")

    text = text.translate(_NATIVE)
    # Helplines: 1800-180-1551, digit by digit.
    text = re.sub(r"\b\d{3,5}-\d{3,4}-\d{3,4}\b", lambda m: ", ".join(one_by_one(p) for p in m[0].split("-")), text)
    text = re.sub(rf"(?:₹|\bRs\.?)\s*({_NUMBER})(?:\s*{lang['rupees']})?", rf"\1 {lang['rupees']}", text)
    # 2021-22 is one farm year, 25-30 is a range.
    text = re.sub(r"\b(20\d\d)-(\d\d)(?!\d)", r"\1 \2", text)
    text = re.sub(rf"({_NUMBER})\s*[-–]\s*(?={_NUMBER})", rf"\1 {lang['to']} ", text)
    return re.sub(_NUMBER, number, text)
