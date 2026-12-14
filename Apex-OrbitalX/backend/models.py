
from sqlalchemy import Column, Integer, String, Text, DateTime
from sqlalchemy.sql import func

from database import Base


class Farmer(Base):
    __tablename__ = "farmers"

    farmer_id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(100), nullable=False)
    phone = Column(String(15), unique=True, nullable=False)
    password_hash = Column(Text, nullable=False)
    village = Column(String(100))
    taluk = Column(String(100), default="Sindhanur")
    district = Column(String(100), default="Raichur")
    created_at = Column(DateTime, server_default=func.now())
