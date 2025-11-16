"use client";

import { useState, useEffect } from "react";
import Image from "next/image";

export default function Chat() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [image, setImage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [modelLoaded, setModelLoaded] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Avoid SSR hydration mismatch
  useEffect(() => {
    setMounted(true);
  }, []);

  // Load model on mount
  useEffect(() => {
    async function loadModel() {
      try {
        const res = await fetch("http://127.0.0.1:8000/load_model");
        if (!res.ok) throw new Error("Failed to load model");
        await res.json();
        setModelLoaded(true);
        console.log("Model loaded successfully");
      } catch (err) {
        console.error("Error loading model:", err);
      }
    }

    loadModel();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!input && !image) return;
    if (!modelLoaded) {
      alert("Model is not loaded yet. Please wait.");
      return;
    }

    setLoading(true);

    const formData = new FormData();
    formData.append("text", input);
    if (image) formData.append("picture", image);

    try {
      console.log("hello");
      const res = await fetch("http://127.0.0.1:8000/process", {
        method: "POST",
        body: formData,
      });
      console.log("test");

      if (!res.ok) throw new Error("Python backend error");
      console.log("again");
      const data = await res.json();

      setMessages((prev) => [
        ...prev,
        { role: "user", content: input },
        { role: "assistant", content: data.text, image: data.annotated_image },
      ]);
    } catch (err) {
      console.error(err);
      setMessages((prev) => [
        ...prev,
        { role: "user", content: input },
        { role: "assistant", content: "Error: could not get response from API." },
      ]);
    }

    setInput("");
    setImage(null);
    setLoading(false);
  }

  if (!mounted) return null; // Avoid SSR hydration mismatch

  return (
    <div className="chatContainer">
      <div className="messagesContainer">
        {messages.map((m, i) => (
          <div
            key={i}
            className={m.role === "assistant" ? "systemMessage" : "userMessage"}
          >
            {m.image && (
              <Image
                src={m.image}
                alt="Annotated result"
                width={400}
                height={400}
                className="uploadedImage"
              />
            )}
            <div className="MessageContent">{m.content}</div>
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="inputForm">
        <input
          type="file"
          accept="image/*"
          onChange={(e) => setImage(e.target.files[0])}
          className="inputField"
        />
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about the image…"
          className="inputField"
        />
        <button type="submit" disabled={loading || !modelLoaded}>
          {loading ? "Processing…" : !modelLoaded ? "Loading Model…" : "Send"}
        </button>
      </form>
    </div>
  );
}
