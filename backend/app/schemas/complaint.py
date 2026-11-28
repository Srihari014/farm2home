from pydantic import BaseModel, Field


class ComplaintCreate(BaseModel):
    order_id: int
    subject: str = Field(..., min_length=3, max_length=200)
    description: str = Field(..., min_length=5)
