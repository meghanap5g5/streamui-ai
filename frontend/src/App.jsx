import { useState } from "react";

export default function App() {
  // 1. Setting up state variables (State boxes)
  const [input, setInput] = useState("");         // Holds what the user is typing
  const [messages, setMessages] = useState([]);   // Holds the conversation history
  const [isLoading, setIsLoading] = useState(false); // Controls loading indicators

  // 2. The core function that consumes the backend's token stream
  const sendMessage = async (e) => {
    e.preventDefault(); // Prevents the webpage from reloading when submitting the form
    if (!input.trim()) return; // Don't send empty messages

    const userMessage = input;
    setInput(""); // Clear the input box instantly for a fast UI feel
    setIsLoading(true);

    // Append the user's message to the chat display box immediately
    setMessages((prev) => [...prev, { role: "user", text: userMessage }]);
    
    // Insert a blank placeholder for the incoming AI response
    setMessages((prev) => [...prev, { role: "ai", text: "" }]);

    try {
      // 3. Fire the POST request to our FastAPI backend endpoint
      const response = await fetch("http://127.0.0.1:8000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userMessage }),
      });

      // 4. Hook into the live browser stream reader
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let aiResponseText = "";

      // 5. Read chunks continuously on a loop until the backend closes the door
      while (true) {
        const { value, done } = await reader.read();
        if (done) break; // Exit loop if the stream is complete

        // Decode the raw binary chunk into readable text string
        const chunkText = decoder.decode(value);
        
        // Clean up the Server-Sent Event formatting ("data: {...}")
        const lines = chunkText.split("\n");
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const jsonData = JSON.parse(line.replace("data: ", ""));
              if (jsonData.text) {
                aiResponseText += jsonData.text;

                // 6. Update the VERY LAST message in state text block with the new tokens
                setMessages((prev) => {
                  const updated = [...prev];
                  updated[updated.length - 1] = { role: "ai", text: aiResponseText };
                  return updated;
                });
              }
            } catch (err) {
              console.log("Parsing chunk issue:", err);
            }
          }
        }
      }
    } catch (error) {
      console.error("Streaming error:", error);
    } finally {
      setIsLoading(false); // Turn off any processing animations
    }
  };

  return (
    <div style={{ maxWidth: "600px", margin: "50px auto", fontFamily: "sans-serif", padding: "20px" }}>
      <h2>⚡ StreamUI-AI Chatbot</h2>
      
      {/* Chat Windows View Box */}
      <div style={{ border: "1px solid #ccc", height: "400px", overflowY: "scroll", padding: "15px", marginBottom: "15px", borderRadius: "8px" }}>
        {messages.map((msg, index) => (
          <div key={index} style={{ margin: "10px 0", textAlign: msg.role === "user" ? "right" : "left" }}>
            <span style={{ display: "inline-block", padding: "10px", borderRadius: "10px", background: msg.role === "user" ? "#007bff" : "#f1f1f1", color: msg.role === "user" ? "white" : "black" }}>
              {msg.text || (isLoading && index === messages.length - 1 ? "Thinking..." : "")}
            </span>
          </div>
        ))}
      </div>

      {/* Input Message Form */}
      <form onSubmit={sendMessage} style={{ display: "flex", gap: "10px" }}>
        <input 
          type="text" 
          value={input} 
          onChange={(e) => setInput(e.target.value)} 
          placeholder="Ask something..." 
          style={{ flex: 1, padding: "10px", borderRadius: "5px", border: "1px solid #ccc" }}
        />
        <button type="submit" style={{ padding: "10px 20px", background: "#28a745", color: "white", border: "none", borderRadius: "5px", cursor: "pointer" }}>
          Send
        </button>
      </form>
    </div>
  );
}
