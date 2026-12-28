import mongoose from "mongoose";

const portfolioSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    name: { type: String, default: "" },
    headline: { type: String, required: true },
    about: { type: String, required: true },
    skills: [{ type: String }],
    experience: [
      {
        title: { type: String, required: true },
        duration: { type: String, default: "" },
        description: { type: String, default: "" },
      },
    ],
    services: [{ type: String }],
    availability: { type: String, default: "" },
  },
  { timestamps: true }
);

const Portfolio = mongoose.model("Portfolio", portfolioSchema);
export default Portfolio;