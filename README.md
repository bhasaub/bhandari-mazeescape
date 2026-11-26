Bhandari MazeEscape

Bhandari MazeEscape is a browser-based maze game developed using React, JavaScript, and Vite. Players navigate through randomly generated mazes and try to reach the exit as quickly as possible.

Features

Procedural Maze Generation: Every new maze is generated using a randomized depth-first search algorithm.

Four Difficulty Levels: Easy, Medium, Hard, and Extreme.

Player Movement: Navigate using keyboard arrow keys, WASD, or on-screen controls.

Wall Collision Detection: Players cannot move through maze walls.

Timer: Tracks how long it takes to complete each maze.

Step Counter: Records the number of successful moves.

Level Progression: Generates progressively larger mazes.

Pause and Resume: Pause gameplay without losing progress.

Restart and New Maze: Restart the current maze or generate a different one.

Personal Best Times: Saves best results using browser localStorage.

Shortest Path: Reveals the shortest possible solution after completing a maze.

Responsive Design: Supports desktop and mobile screens.

Extreme Mode: Limits visibility to nearby maze cells.

Technologies Used

React

JavaScript (JSX)

HTML

CSS

Vite

How to Run

1. Install Node.js.

2. Open the project folder in Visual Studio Code.

3. Open the terminal and install dependencies:

npm install

4. Start the development server:

npm run dev

5. Open the local address displayed in the terminal, usually:

http://localhost:5173/

To create a production build, run:

npm run build

How to Play

Select your preferred difficulty.

Navigate the green player through the maze.

Avoid walls and find the yellow exit.

Complete the maze as quickly as possible.

Review your completion time and number of moves.

Continue to the next level or generate another maze.

Maze Generation Algorithm

The game uses randomized depth-first search to generate its mazes.

The algorithm begins with a grid of cells surrounded by walls. It randomly visits neighboring cells and removes walls to create connected pathways.

This ensures that every generated maze has a valid path from the entrance to the exit.

Breadth-first search is used to calculate a shortest path through the maze, allowing players to compare their moves against an optimal route after completing a level.

Project Credits

Bhandari MazeEscape

Powered by Codyza