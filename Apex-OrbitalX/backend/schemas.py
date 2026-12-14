
import re

from pydantic import BaseModel, ConfigDict, Field, field_validator

_INDIAN_MOBILE = re.compile(r"^[6-9]\d{9}$")


def normalize_indian_mobile(value: str) -> str:
    """
    Store every phone number in one canonical form: 10 digits, no prefix.

    "+91 98765 43210", "098765-43210" and "9876543210" all become
    "9876543210", so one farmer cannot accidentally create several
    accounts and always logs in with whatever format they type.
    """
    if len(value) > 20:  # bound the input before doing any work on it
        raise ValueError("Enter a valid 10-digit Indian mobile number")
    number = re.sub(r"[\s\-().]", "", value)
    if number.startswith("+91"):
        number = number[3:]
    elif number.startswith("91") and len(number) == 12:
        number = number[2:]
    elif number.startswith("0") and len(number) == 11:
        number = number[1:]

    if not _INDIAN_MOBILE.fullmatch(number):
        raise ValueError("Enter a valid 10-digit Indian mobile number")
    return number


class FarmerCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    phone: str   # length + format checked by normalize_indian_mobile
    # max_length stops multi-megabyte "passwords" from tying up Argon2.
    password: str = Field(min_length=8, max_length=128)
    village: str = Field(min_length=2, max_length=100)

    @field_validator("full_name", "village")
    @classmethod
    def strip_and_check(cls, value: str) -> str:
        value = " ".join(value.split())   # trim + collapse inner spaces
        if len(value) < 2:
            raise ValueError("Must contain at least 2 characters")
        return value

    @field_validator("phone")
    @classmethod
    def normalize_phone(cls, value: str) -> str:
        return normalize_indian_mobile(value)


class FarmerResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    farmer_id: int
    full_name: str
    phone: str
    village: str | None = None
    taluk: str | None = None
    district: str | None = None


class FarmerLogin(BaseModel):
    phone: str   # length + format checked by normalize_indian_mobile
    # Generous upper bound so no existing account is ever locked out,
    # while still rejecting abusive payloads.
    password: str = Field(min_length=1, max_length=1024)

    @field_validator("phone")
    @classmethod
    def normalize_phone(cls, value: str) -> str:
        return normalize_indian_mobile(value)


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int          # seconds until the token expires
    farmer: FarmerResponse
