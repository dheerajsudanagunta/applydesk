
import os
from dotenv import load_dotenv
from google import genai
import anthropic

load_dotenv()


def stream_model(model, prompt, usage):

    if model == "gemini":

        client = genai.Client(
            api_key=os.getenv("GEMINI_API_KEY")
        )

        response = client.models.generate_content_stream(
            model=os.getenv("GEMINI_MODEL"),
            contents=prompt
        )

        for chunk in response:

            if chunk.usage_metadata:
                metadata = chunk.usage_metadata

                usage["input"] = (
                    metadata.prompt_token_count or 0
                )

                usage["output"] = (
                    (metadata.candidates_token_count or 0)
                    + (metadata.thoughts_token_count or 0)
                )

            if chunk.text:
                yield chunk.text

    elif model == "claude":

        client = anthropic.Anthropic(
            api_key=os.getenv("ANTHROPIC_API_KEY"),
            max_retries=0
        )

        with client.messages.stream(
            model=os.getenv("ANTHROPIC_MODEL"),
            max_tokens=2048,
            messages=[
                {"role": "user", "content": prompt}
            ]
        ) as stream:

            for text in stream.text_stream:
                yield text

            message = stream.get_final_message()

            usage["input"] = message.usage.input_tokens
            usage["output"] = message.usage.output_tokens

    else:
        raise ValueError("Unsupported model")
