import asyncio
from datetime import datetime
from typing import Any, Awaitable, Callable, Dict, List
import httpx

from ..events import registry
from ..models import ProductionRequest
from ..settings_store import settings_store
from .service import zalo_bot


async def daily_report_scheduler_loop() -> None:
    """
    Lightweight async daily scheduler checking every 30s.
    Automatically dispatches the Daily Summary Report to Zalo at DAILY_REPORT_TIME (default 21:00).
    """
    last_sent_date = ""
    while True:
        try:
            target_hhmm = str(settings_store.get("daily_report_time", "21:00")).strip()
            now = datetime.now()
            today_key = now.strftime("%Y-%m-%d")
            current_hhmm = now.strftime("%H:%M")

            if current_hhmm == target_hhmm and last_sent_date != today_key:
                last_sent_date = today_key
                await zalo_bot.send_daily_summary()
        except Exception:
            pass
        await asyncio.sleep(30)


def _extract_updates(data: Any) -> List[Dict[str, Any]]:
    if not isinstance(data, dict) or not data.get("ok"):
        return []
    res = data.get("result")
    if isinstance(res, list):
        return [item for item in res if isinstance(item, dict)]
    if isinstance(res, dict) and res:
        return [res]
    return []


async def zalo_polling_loop(
    start_job_cb: Callable[[ProductionRequest], Awaitable[Dict[str, Any]]],
) -> None:
    """
    24/7 Long-Polling loop for Zalo Bot Platform (`bot-api.zapps.me/bot<TOKEN>/getUpdates`).
    Works 100% locally on localhost — NO HTTPS, NO ngrok, NO public domain required!
    """
    verified_token = ""
    while True:
        token = str(settings_store.get("zalo_oa_access_token", "")).strip()
        if ":" not in token or len(token) < 20:
            await asyncio.sleep(5)
            continue

        if token != verified_token:
            info = await zalo_bot.verify_bot()
            if info:
                verified_token = token
                bot_name = info.get("display_name") or info.get("account_name") or "Zalo Bot"
                registry.add_activity(
                    "zalo",
                    f"Đã kết nối Zalo Bot '{bot_name}' (Long-Polling trực tiếp — không cần HTTPS).",
                )

        try:
            async with httpx.AsyncClient(timeout=35.0) as client:
                resp = await client.post(
                    f"https://bot-api.zapps.me/bot{token}/getUpdates",
                    headers={"Content-Type": "application/json"},
                    json={"timeout": "25"},
                )
                if resp.status_code == 200:
                    updates = _extract_updates(resp.json())
                    for upd in updates:
                        msg = upd.get("message") if isinstance(upd.get("message"), dict) else upd
                        if not isinstance(msg, dict):
                            continue
                        text = str(msg.get("text", "")).strip()
                        if not text:
                            continue

                        chat = msg.get("chat") if isinstance(msg.get("chat"), dict) else {}
                        frm = msg.get("from") if isinstance(msg.get("from"), dict) else {}
                        chat_id = str(chat.get("id") or frm.get("id") or "").strip()
                        msg_id = str(msg.get("message_id") or upd.get("update_id") or f"{chat_id}:{text}:{msg.get('date', '')}")

                        if not chat_id or msg_id in zalo_bot.seen_message_ids:
                            continue
                        zalo_bot.seen_message_ids.add(msg_id)
                        if len(zalo_bot.seen_message_ids) > 500:
                            zalo_bot.seen_message_ids = set(list(zalo_bot.seen_message_ids)[-250:])

                        await zalo_bot.handle_command(
                            raw_text=text,
                            sender_id=chat_id,
                            start_job_cb=start_job_cb,
                        )
                else:
                    await asyncio.sleep(4)
        except Exception:
            await asyncio.sleep(4)
