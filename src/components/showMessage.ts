export function showMessage(type: "error" | "info" | "success", text: string) {
    void import("antd/es/message")
        .then(({ default: message }) => { message[type](text); })
        .catch((error) => console.error(text, error));
}
