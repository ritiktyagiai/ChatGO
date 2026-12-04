/**
 * ChatGO - Frontend Application Logic
 * 
 * Features:
 * - Seamless chat UI transition from centered welcome screen to chat stream.
 * - Integration with FastAPI backend at http://127.0.0.1:8000/chat
 * - Enter to send, Shift + Enter for newline
 * - Auto-expanding textarea input
 * - Loading indicator with animated dots during AI generation
 * - New chat reset functionality
 * - Responsive mobile sidebar toggle
 */

// Configuration: FastAPI Backend endpoint

// local testing
// const BACKEND_URL = "http://127.0.0.1:8000/chat";

const BACKEND_URL = "https://chatgo-9pgk.onrender.com/chat";

// DOM Elements
const chatWrapper = document.getElementById("chat-wrapper");
const welcomeView = document.getElementById("welcome-view");
const messagesContainer = document.getElementById("messages-container");
const chatForm = document.getElementById("chat-form");
const userInput = document.getElementById("user-input");
const sendBtn = document.getElementById("send-btn");
const newChatBtn = document.getElementById("new-chat-btn");
const mobileNewChatBtn = document.getElementById("mobile-new-chat-btn");
const mobileMenuBtn = document.getElementById("mobile-menu-btn");
const sidebarCloseBtn = document.getElementById("sidebar-close-btn");
const sidebar = document.getElementById("sidebar");
const sidebarOverlay = document.getElementById("sidebar-overlay");
const recentsList = document.getElementById("recents-list");

// State flags
let isGenerating = false;
let currentChatTitleSet = false;

/**
 * Returns a persistent user_id stored in localStorage so Mem0 remembers the user across chats.
 */
function getUserId() {
  let userId = localStorage.getItem("chatgo_user_id");
  if (!userId) {
    const randomPart =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID().slice(0, 8)
        : Math.random().toString(36).slice(2, 10);
    userId = `user_${randomPart}`;
    localStorage.setItem("chatgo_user_id", userId);
  }
  return userId;
}

/* ==========================================================================
   Auto-resize Textarea
   ========================================================================== */
function adjustTextareaHeight() {
  userInput.style.height = "auto";
  // Constrain max height to 160px
  const nextHeight = Math.min(userInput.scrollHeight, 160);
  userInput.style.height = `${nextHeight}px`;
}

// Reset textarea height to default single line
function resetTextareaHeight() {
  userInput.style.height = "auto";
}

/* ==========================================================================
   Chat Layout State Management
   ========================================================================== */
function ensureChatMode() {
  if (chatWrapper.classList.contains("empty-state")) {
    chatWrapper.classList.remove("empty-state");
    chatWrapper.classList.add("has-messages");
  }
}

function resetToEmptyState() {
  messagesContainer.innerHTML = "";
  chatWrapper.classList.remove("has-messages");
  chatWrapper.classList.add("empty-state");
  userInput.value = "";
  resetTextareaHeight();
  currentChatTitleSet = false;
  userInput.focus();
}

/**
 * Adds an authentic user chat title to the Recents list.
 * @param {string} title - The query or title of the conversation
 */
function addRecentChat(title) {
  if (!recentsList) return;
  const item = document.createElement("li");
  item.classList.add("recent-item");
  item.textContent = title;
  recentsList.prepend(item);
}

/* ==========================================================================
   Message Rendering Functions
   ========================================================================== */

/**
 * Appends a message to the chat container.
 * @param {string} text - Message content
 * @param {'user'|'assistant'} sender - 'user' or 'assistant'
 * @param {boolean} isError - Whether the message is an error notification
 */
function appendMessage(text, sender, isError = false) {
  ensureChatMode();

  const row = document.createElement("div");
  row.classList.add("message-row", sender);

  if (sender === "user") {
    const bubble = document.createElement("div");
    bubble.classList.add("message-bubble");
    bubble.textContent = text;
    row.appendChild(bubble);
  } else {
    // Assistant message includes a clean ChatGO avatar icon
    const contentWrapper = document.createElement("div");
    contentWrapper.classList.add("message-content-wrapper");

    const avatar = document.createElement("div");
    avatar.classList.add("ai-avatar");
    avatar.textContent = "GO";

    const bubble = document.createElement("div");
    bubble.classList.add("message-bubble");
    if (isError) {
      bubble.classList.add("error-message");
    }
    bubble.textContent = text;

    contentWrapper.appendChild(avatar);
    contentWrapper.appendChild(bubble);
    row.appendChild(contentWrapper);
  }

  messagesContainer.appendChild(row);
  scrollToBottom();
}

/**
 * Creates and appends the typing / loading indicator.
 * @returns {HTMLElement} The loading indicator element
 */
function showLoadingIndicator() {
  ensureChatMode();

  const row = document.createElement("div");
  row.classList.add("message-row", "assistant");
  row.id = "loading-indicator-row";

  const contentWrapper = document.createElement("div");
  contentWrapper.classList.add("message-content-wrapper");

  const avatar = document.createElement("div");
  avatar.classList.add("ai-avatar");
  avatar.textContent = "GO";

  const bubble = document.createElement("div");
  bubble.classList.add("message-bubble");

  const indicator = document.createElement("div");
  indicator.classList.add("typing-indicator");
  indicator.innerHTML = `
    <span class="typing-dot"></span>
    <span class="typing-dot"></span>
    <span class="typing-dot"></span>
  `;

  bubble.appendChild(indicator);
  contentWrapper.appendChild(avatar);
  contentWrapper.appendChild(bubble);
  row.appendChild(contentWrapper);

  messagesContainer.appendChild(row);
  scrollToBottom();

  return row;
}

/**
 * Removes the loading indicator element.
 */
function hideLoadingIndicator() {
  const loadingElement = document.getElementById("loading-indicator-row");
  if (loadingElement) {
    loadingElement.remove();
  }
}

/**
 * Smoothly scrolls the messages container to the bottom.
 */
function scrollToBottom() {
  messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

/* ==========================================================================
   Sending Messages & Backend Fetch
   ========================================================================== */

/**
 * Handles sending user input and requesting response from FastAPI backend.
 */
async function handleSendMessage() {
  const messageText = userInput.value.trim();

  // Guard against empty messages or when currently awaiting a response
  if (!messageText || isGenerating) {
    return;
  }

  // Set generating state
  isGenerating = true;
  sendBtn.disabled = true;

  // 1. Display user message
  appendMessage(messageText, "user");

  // Dynamically record user's conversation title in Recents
  if (!currentChatTitleSet) {
    addRecentChat(messageText);
    currentChatTitleSet = true;
  }

  // Clear input field and reset its height
  userInput.value = "";
  resetTextareaHeight();

  // 2. Display loading indicator
  showLoadingIndicator();

  try {
    // 3. Make POST request to FastAPI backend with persistent user_id
    const response = await fetch(BACKEND_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: messageText,
        user_id: getUserId(),
      }),
    });

    if (!response.ok) {
      throw new Error(`Server returned status ${response.status}`);
    }

    const data = await response.json();

    // 4. Remove loading indicator and display AI response
    hideLoadingIndicator();

    if (data && typeof data.response !== "undefined") {
      appendMessage(data.response, "assistant");
    } else {
      appendMessage("Received an unexpected response format from the server.", "assistant", true);
    }
  } catch (error) {
    console.error("Error communicating with ChatGO backend:", error);
    hideLoadingIndicator();
    appendMessage(
      `Unable to reach ChatGO backend at ${BACKEND_URL}. Please ensure your FastAPI server is running with 'uvicorn backend.main:app --reload'.`,
      "assistant",
      true
    );
  } finally {
    // Reset generating state
    isGenerating = false;
    sendBtn.disabled = false;
    userInput.focus();
  }
}

/* ==========================================================================
   Event Listeners
   ========================================================================== */

// Auto-adjust textarea height on input
userInput.addEventListener("input", adjustTextareaHeight);

// Keyboard handling: Enter to send, Shift + Enter for newline
userInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    handleSendMessage();
  }
});

// Submit button click
chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  handleSendMessage();
});

// "New chat" button: Resets conversation to centered welcome screen
function startNewChat() {
  if (isGenerating) return;
  resetToEmptyState();
  closeSidebar();
}

newChatBtn.addEventListener("click", startNewChat);
if (mobileNewChatBtn) {
  mobileNewChatBtn.addEventListener("click", startNewChat);
}

// Event listener delegation for dynamically added recent chat items
if (recentsList) {
  recentsList.addEventListener("click", (e) => {
    if (e.target && e.target.classList.contains("recent-item")) {
      userInput.value = e.target.textContent.trim();
      adjustTextareaHeight();
      closeSidebar();
      userInput.focus();
    }
  });
}

/* ==========================================================================
   Mobile Sidebar Navigation
   ========================================================================== */
function openSidebar() {
  sidebar.classList.add("open");
  sidebarOverlay.classList.add("active");
}

function closeSidebar() {
  sidebar.classList.remove("open");
  sidebarOverlay.classList.remove("active");
}

if (mobileMenuBtn) {
  mobileMenuBtn.addEventListener("click", openSidebar);
}

if (sidebarCloseBtn) {
  sidebarCloseBtn.addEventListener("click", closeSidebar);
}

if (sidebarOverlay) {
  sidebarOverlay.addEventListener("click", closeSidebar);
}

// Focus input on load
window.addEventListener("DOMContentLoaded", () => {
  userInput.focus();
});
