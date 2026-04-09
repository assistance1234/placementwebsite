import express from "express";
import bcrypt from 'bcryptjs';

import User from "../models/userModel.js";
import {
  createUser,
  getUserById,
  updateUser,
  signIn,
  saveProgress,
  getProgress,
  getLeaderboard,
} from "../controllers/userController.js";

const router = express.Router();

// Route to create a new user
router.post("/users", createUser);

// Route to get user details by ID
router.get("/users/:id", getUserById);

// Route to update user information
router.put("/users/:id", updateUser);

// Signup route
router.post("/signup", async (req, res) => {
  const { name, email, password } = req.body;

  try {
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: "User already exists" });
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = new User({ name, email, password: hashedPassword });
    await newUser.save();
    res.status(201).json({ message: "User registered successfully" });
  } catch (error) {
    console.error("Error during user registration:", error);
    res.status(500).json({
      message: "Error registering user",
      error: error.message,
    });
  }
});

// Login route
router.post("/login", signIn);

// Save progress route
router.post("/progress", saveProgress);

// Get progress route
router.get("/progress/:userId/:courseId", getProgress);

// Get leaderboard route
router.get("/leaderboard", getLeaderboard);

export default router;