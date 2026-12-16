
(() => {

    const button = document.getElementById("ai-analyze");

    button.addEventListener("click", async () => {

        const output = document.getElementById("ai-output");
        const status = document.getElementById("ai-status");
        const log = document.getElementById("ai-log");

        const payload = {
            resume: document.getElementById("ai-resume").value,
            job_description: document.getElementById("ai-jd").value,
            model: document.getElementById("ai-model").value
        };

        if (!payload.resume.trim() ||
            !payload.job_description.trim()) {

            status.textContent = "Enter resume and job description";
            return;
        }

        output.textContent = "";
        log.textContent = "";
        status.textContent = "Connecting to AI...";
        button.disabled = true;

        let completed = false;

        try {

            const response = await fetch(
                "http://127.0.0.1:8000/analyze",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(payload)
                }
            );

            if (!response.ok) {
                throw new Error(
                    "Backend error: " + response.status
                );
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();

            let buffer = "";

            while (true) {

                const { done, value } = await reader.read();

                if (done) break;

                buffer += decoder.decode(value, {
                    stream: true
                });

                const messages = buffer.split("\n\n");
                buffer = messages.pop();

                for (const message of messages) {

                    if (!message.startsWith("data: ")) {
                        continue;
                    }

                    const event = JSON.parse(
                        message.slice(6)
                    );

                    if (event.type === "attempt") {

                        output.textContent = "";

                        status.textContent =
                            "Attempt " + event.number;

                        log.textContent +=
                            "Attempt " + event.number + "\n";
                    }

                    if (event.type === "chunk") {
                        output.textContent += event.text;
                    }

                    if (event.type === "validation_error") {

                        status.textContent = "Validation failed";

                        log.textContent +=
                            event.message + "\n";
                    }

                    if (event.type === "result") {

                        completed = true;

                        status.textContent =
                            "JSON validation passed";

                        output.textContent =
                            JSON.stringify(event, null, 2);

                        log.textContent +=
                            "Validation successful\n";
                    }

                    if (event.type === "error") {

                        completed = true;

                        status.textContent = event.message;
                    }
                }
            }

            if (!completed) {
                throw new Error(
                    "Stream ended before final result"
                );
            }

        } catch (error) {

            status.textContent = error.message;

        } finally {

            button.disabled = false;
        }
    });

})();
