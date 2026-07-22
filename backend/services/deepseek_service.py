"""
SiliconFlow AI Service - Handles chat completion requests via SiliconFlow API.
Uses OpenAI-compatible format with SSE streaming support.
"""
import json
import logging
import os
from typing import AsyncGenerator

import httpx

logger = logging.getLogger(__name__)

# SiliconFlow API configuration
SILICONFLOW_API_URL = "https://api.siliconflow.cn/v1/chat/completions"
DEFAULT_MODEL = "deepseek-ai/DeepSeek-V3"


def get_api_key() -> str:
    """Get SiliconFlow API key from environment variables."""
    api_key = os.environ.get("SILICONFLOW_API_KEY", "")
    if not api_key:
        raise ValueError(
            "SILICONFLOW_API_KEY environment variable is not set. "
            "Please configure your SiliconFlow API key."
        )
    return api_key


async def chat_completion_stream(
    messages: list[dict],
    model: str = DEFAULT_MODEL,
    temperature: float = 0.7,
    max_tokens: int = 8192,
) -> AsyncGenerator[str, None]:
    """
    Stream chat completion from SiliconFlow API using SSE.
    Yields SSE-formatted data events.
    """
    api_key = get_api_key()

    payload = {
        "model": model,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
        "stream": True,
    }

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "Accept": "text/event-stream",
    }

    logger.info(f"Starting SiliconFlow streaming chat completion with model: {model}")

    async with httpx.AsyncClient(timeout=120.0) as client:
        async with client.stream(
            "POST",
            SILICONFLOW_API_URL,
            json=payload,
            headers=headers,
        ) as response:
            if response.status_code != 200:
                error_body = await response.aread()
                error_text = error_body.decode("utf-8", errors="replace")
                logger.error(f"SiliconFlow API error {response.status_code}: {error_text}")
                yield f"data: {json.dumps({'error': error_text})}\n\n"
                return

            async for line in response.aiter_lines():
                if not line:
                    continue
                if line.startswith("data: "):
                    data_str = line[6:]
                    if data_str.strip() == "[DONE]":
                        yield "data: [DONE]\n\n"
                        break
                    try:
                        data = json.loads(data_str)
                        # Extract content from OpenAI-compatible response
                        choices = data.get("choices", [])
                        if choices:
                            delta = choices[0].get("delta", {})
                            content = delta.get("content", "")
                            if content:
                                yield f"data: {json.dumps({'content': content})}\n\n"
                    except json.JSONDecodeError:
                        logger.warning(f"Failed to parse SSE data: {data_str[:100]}")
                        continue

    logger.info("SiliconFlow streaming chat completion finished")


async def chat_completion(
    messages: list[dict],
    model: str = DEFAULT_MODEL,
    temperature: float = 0.7,
    max_tokens: int = 8192,
) -> str:
    """
    Non-streaming chat completion from SiliconFlow API.
    Returns the full response content.
    """
    api_key = get_api_key()

    payload = {
        "model": model,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
        "stream": False,
    }

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }

    logger.info(f"Starting SiliconFlow chat completion with model: {model}")

    async with httpx.AsyncClient(timeout=120.0) as client:
        response = await client.post(
            SILICONFLOW_API_URL,
            json=payload,
            headers=headers,
        )

        if response.status_code != 200:
            error_text = response.text
            logger.error(f"SiliconFlow API error {response.status_code}: {error_text}")
            raise Exception(f"SiliconFlow API error: {error_text}")

        data = response.json()
        choices = data.get("choices", [])
        if not choices:
            raise Exception("No response from SiliconFlow API")

        content = choices[0].get("message", {}).get("content", "")
        logger.info(f"SiliconFlow chat completion finished, length: {len(content)}")
        return content