import User from "../models/user.model.js";
import bcrypt from "bcryptjs";
import { generateToken } from "../lib/utils.js";
import cloudinary from "../lib/cloudinary.js";
import { Types } from "mongoose";

export const signup = async (req, res) => {
  const { fullName, email, password } = req.body;
  console.log(fullName, email, password);

  if (!fullName || !email || !password) {
    return res.status(400).json({ message: "All fields are required." });
  }

  try {
    if (password.length < 6) {
      return res
        .status(400)
        .json({ message: "Password must be at least 6 characters." });
    }
    const user = await User.findOne({ email });
    // console.log(user.fullName, user.email, user.password);
    if (user) {
      return res.status(400).json({ message: "Email already exists." });
    }
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = new User({
      fullName: fullName,
      email: email,
      password: hashedPassword,
    });

    if (newUser) {
      generateToken(newUser._id, res);
      await newUser.save();
      res.status(201).json({
        _id: newUser._id,
        fullName: newUser.fullName,
        email: newUser.email,
        profilePic: newUser.profilePic,
      });
    } else {
      return res.status(400).json({ message: "Invalid user data" });
    }
  } catch (error) {
    console.log("error is signup controller", error.message);
    return res.status(500).json({ message: "Internal Server Error" });
  }
};
export const login = async (req, res) => {
  console.log("trying to log in ");
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });

    if (!user) {
      return res.status(400).json({ message: "Invalid credentials." });
    }
    const passwordIsCorrect = await bcrypt.compare(password, user.password);
    if (!passwordIsCorrect) {
      console.log("incorrect password");
      return res.status(400).json({ message: "Invalid credentials." });
    }

    generateToken(user._id, res);
    console.log("success");
    return res.status(200).json({
      _id: user._id,
      fullName: user.fullName,
      email: user.email,

      profilePic: user.profilePic,
    });
  } catch (error) {
    console.log("error is login controller", error.message);
    return res
      .status(502)
      .json({ message: "Internal Server Error", error: error.message });
  }
};

export const logout = (req, res) => {
  try {
    res.cookie("jwt", "", { maxAge: 0 });
    return res.status(200).json({ message: "Logged out successfully" });
  } catch (error) {
    console.log("error is logout controller", error.message);
    return res.status(500).json({ message: "Internal Server Error" });
  }
};

export const updateProfile = async (req, res) => {
  try {
    const userId = req.user._id;

    const { profilePic, fullName } = req.body;

    const updateFields = {};

    if (typeof fullName === "string") {
      const trimmed = fullName.trim();
      if (!trimmed) {
        return res.status(400).json({ message: "Full name cannot be empty" });
      }
      if (trimmed.length > 60) {
        return res
          .status(400)
          .json({ message: "Full name must be at most 60 characters" });
      }
      updateFields.fullName = trimmed;
    }

    if (profilePic) {
      const uploadResponse = await cloudinary.uploader.upload(profilePic, {
        folder: "profiles",
        transformation: [{ width: 512, height: 512, crop: "limit" }],
      });
      updateFields.profilePic = uploadResponse.secure_url;
    }

    if (!Object.keys(updateFields).length) {
      return res.status(400).json({
        message: "Nothing to update (fullName or profilePic required)",
      });
    }

    const updatedUser = await User.findByIdAndUpdate(userId, updateFields, {
      new: true,
      select: "_id fullName email profilePic createdAt lastSeen",
    });

    return res.status(200).json(updatedUser);
  } catch (error) {
    console.log("error in updateProfile controller", error.message);
    return res.status(500).json({ message: "Internal Server Error" });
  }
};

export const checkAuth = (req, res) => {
  console.log("I am in checkAuth");
  try {
    res.status(200).json(req.user);
  } catch (error) {
    console.log("Error in checkAuth controller ", error.message);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

export async function getPublicUserProfile(req, res) {
  try {
    const { id } = req.params;
    if (!Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid user id" });
    }

    const u = await User.findById(id)
      .select("_id fullName email profilePic lastSeen createdAt")
      .lean();

    console.log("getPublicUserProfile");

    if (!u) return res.status(404).json({ error: "User not founddddddd" });

    return res.json(u);
  } catch (e) {
    console.error("getPublicUserProfile", e);
    res.status(500).json({ error: "Internal Server Error" });
  }
}
