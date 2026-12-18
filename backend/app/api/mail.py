"""메일 주소 저장과 보내기. 저장한 주소는 어떤 응답에도 다시 내보내지 않는다."""

from typing import Annotated

from fastapi import APIRouter, BackgroundTasks
from pydantic import BaseModel, BeforeValidator, EmailStr

from app.api.deps import MailerDep, VisitorDep
from app.services.mail import CITY

router = APIRouter(prefix="/mail", tags=["mail"])


class MailIn(BaseModel):
    email: Annotated[EmailStr, BeforeValidator(lambda v: v.strip() if isinstance(v, str) else v)]
    shop_id: str | None


class MailOut(BaseModel):
    email: str


@router.put("")
def save_mail(
    body: MailIn, visitor: VisitorDep, mailer: MailerDep, tasks: BackgroundTasks
) -> MailOut:
    target = body.shop_id or CITY
    with visitor.write() as visit:
        if body.shop_id is not None:
            visit.shop(body.shop_id)
        visit.state.mails[target] = body.email
        outgoing = mailer.pick(visit, [target])
    tasks.add_task(mailer.deliver, visitor, outgoing)
    return MailOut(email=body.email)
