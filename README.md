# 🏗️ Simple Crane Game (確率機)

A cute, probability-based 2D crane game built with HTML5 Canvas.

![Game Screenshot](https://github.com/user-attachments/assets/placeholder)

## 🎮 How to Play

1.  **Move**: Use `Left Arrow` / `Right Arrow` to position the crane.
2.  **Drop**: Press `Spacebar` to drop the claw.
3.  **Win**: Catch a prize and successfully bring it to the **GOAL** area!

## 🕹️ Controls

| Key | Action |
| :--- | :--- |
| **← / →** | Move Crane Left / Right |
| **Space** | Drop Claw |
| **Click** | Enable Audio (Required for BGM/SE) |

## ✨ Features

-   **Cute Aesthetics**: Pastel colors and prizes with cute faces.
-   **Varied Prizes**: Stars, Circles, Triangles, and Squares.
-   **Realistic Physics**: Sort of! Prizes have gravity and collision.
-   **Probability Machine Logic**:
    -   The game operates on a "cycle" (default 1-10 turns).
    -   **Lamps**: Top lamps show the current turn count.
    -   **Winning Turn**: One lamp is Red. This is the guaranteed win turn (randomly chosen between 3 and 10).
    -   **Forced Drop**: If it's *not* the winning turn, the crane might "accidentally" drop the prize mid-air! 😈
-   **Audio**: Arcade-style BGM and sound effects (Web Audio API).

## 🛠️ Technology

-   HTML5 Canvas
-   Vanilla JavaScript (No libraries)
-   CSS3
-   Web Audio API

## 🚀 How to Run Locally

Simply open `index.html` in your web browser!

---
*Created with Gemini Agentic Coding*
