"""
SiliconFlow API Router - Proxies AI chat requests to SiliconFlow API.
Supports streaming responses via Server-Sent Events (SSE).
"""
import logging
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from dependencies.auth import get_current_user
from schemas.auth import UserResponse
from services.deepseek_service import chat_completion_stream, chat_completion

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/deepseek", tags=["ai"])


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    messages: list[ChatMessage]
    model: str = "deepseek-ai/DeepSeek-V3"
    temperature: float = 0.7
    max_tokens: int = 8192
    stream: bool = True


class ChatResponse(BaseModel):
    content: str


@router.post("/chat")
async def deepseek_chat(
    data: ChatRequest,
    current_user: UserResponse = Depends(get_current_user),
):
    """
    Proxy chat completion requests to SiliconFlow API.
    Supports both streaming (SSE) and non-streaming responses.
    Requires authentication.
    """
    try:
        messages = [{"role": m.role, "content": m.content} for m in data.messages]

        if data.stream:
            # Return streaming response as SSE
            return StreamingResponse(
                chat_completion_stream(
                    messages=messages,
                    model=data.model,
                    temperature=data.temperature,
                    max_tokens=data.max_tokens,
                ),
                media_type="text/event-stream",
                headers={
                    "Cache-Control": "no-cache",
                    "Connection": "keep-alive",
                    "X-Accel-Buffering": "no",
                },
            )
        else:
            # Non-streaming response
            content = await chat_completion(
                messages=messages,
                model=data.model,
                temperature=data.temperature,
                max_tokens=data.max_tokens,
            )
            return ChatResponse(content=content)

    except ValueError as e:
        # API key not configured
        logger.error(f"SiliconFlow configuration error: {e}")
        raise HTTPException(
            status_code=503,
            detail="AI service is not configured. Please set up the SiliconFlow API key.",
        )
    except Exception as e:
        logger.error(f"SiliconFlow chat error: {e}")
        error_msg = str(e)
        if "balance" in error_msg.lower() or "insufficient" in error_msg.lower():
            raise HTTPException(
                status_code=402,
                detail="SiliconFlow API balance is insufficient. Please top up your SiliconFlow account.",
            )
        raise HTTPException(
            status_code=500,
            detail=f"AI service error: {error_msg}",
        )