"""
Basic in-memory login rate limiter (no extra dependencies).

It counts FAILED login attempts in a sliding time window:
  * per phone number  - stops password guessing against one account,
  * per client IP     - stops one machine trying many accounts.
A successful login clears the counter for that phone number.

Limitations (fine for the MVP, worth knowing):
  * State lives in this process's memory: it resets when the server
    restarts and is not shared between multiple worker processes.
    A production deployment would move this to Redis or the database.
  * Behind a reverse proxy every request may share the proxy's IP; the
    proxy's X-Forwarded-For header would then need to be trusted instead.
"""

import math
import threading
import time
from collections import deque


class LoginRateLimiter:
    def __init__(
        self,
        max_failures_per_phone: int = 5,
        max_failures_per_ip: int = 20,
        window_seconds: int = 15 * 60,
    ):
        self.max_per_phone = max_failures_per_phone
        self.max_per_ip = max_failures_per_ip
        self.window = window_seconds
        self._failures: dict[str, deque[float]] = {}
        # FastAPI runs normal `def` endpoints in a thread pool, so access
        # to the shared dict must be protected by a lock.
        self._lock = threading.Lock()

    def _recent(self, key: str, now: float) -> deque[float]:
        attempts = self._failures.get(key)
        if attempts is None:
            return deque()
        while attempts and attempts[0] <= now - self.window:
            attempts.popleft()
        if not attempts:
            del self._failures[key]
            return deque()
        return attempts

    def retry_after(self, ip: str, phone: str) -> int | None:
        """Seconds the client must wait, or None if it may try now."""
        now = time.monotonic()
        with self._lock:
            waits = []
            for key, limit in ((f"phone:{phone}", self.max_per_phone),
                               (f"ip:{ip}", self.max_per_ip)):
                attempts = self._recent(key, now)
                if len(attempts) >= limit:
                    # Blocked until the oldest counted failure leaves the window.
                    waits.append(attempts[0] + self.window - now)
            return max(1, math.ceil(max(waits))) if waits else None

    def record_failure(self, ip: str, phone: str) -> None:
        now = time.monotonic()
        with self._lock:
            for key in (f"phone:{phone}", f"ip:{ip}"):
                self._failures.setdefault(key, deque()).append(now)
            # Occasional sweep so abandoned keys don't accumulate forever.
            if len(self._failures) > 10_000:
                for key in list(self._failures):
                    self._recent(key, now)

    def reset_phone(self, phone: str) -> None:
        with self._lock:
            self._failures.pop(f"phone:{phone}", None)

    def clear(self) -> None:
        with self._lock:
            self._failures.clear()


login_limiter = LoginRateLimiter()
