import Domain from "../../../models/domain.model.js";
import mongoose from "mongoose";

// CREATE - Add new domain
export const createDomain = async (req, res) => {
  try {
    const { name, code } = req.body;

    if (!name || !code) {
      return res.status(400).json({ message: "Domain name and code are required." });
    }

    const existingDomain = await Domain.findOne({
      $or: [{ name }, { code }]
    });

    if (existingDomain) {
      return res.status(409).json({ message: "Domain with this name or code already exists." });
    }

    const domain = new Domain({
      name,
      code: code.toUpperCase(),
    });

    await domain.save();

    res.status(201).json({
      message: "Domain created successfully",
      data: domain,
    });
  } catch (error) {
    console.error("Error creating domain:", error);
    res.status(500).json({ message: "An error occurred while creating the domain." });
  }
};

// READ - Get all domains
export const getAllDomains = async (req, res) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    const [domains, totalDomains] = await Promise.all([
      Domain.find()
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Domain.countDocuments()
    ]);

    res.status(200).json({
      message: "Domains retrieved successfully",
      data: domains,
      pagination: {
        totalDomains,
        totalPages: Math.ceil(totalDomains / limit),
        currentPage: page,
        limit
      }
    });
  } catch (error) {
    console.error("Error fetching domains:", error);
    res.status(500).json({ message: "An error occurred while fetching domains." });
  }
};

// READ - Get domain by ID
export const getDomainById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid domain ID format." });
    }

    const domain = await Domain.findById(id).lean();

    if (!domain) {
      return res.status(404).json({ message: "Domain not found." });
    }

    res.status(200).json({
      message: "Domain retrieved successfully",
      data: domain,
    });
  } catch (error) {
    console.error("Error fetching domain:", error);
    res.status(500).json({ message: "An error occurred while fetching the domain." });
  }
};

// UPDATE - Update domain by ID
export const updateDomain = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid domain ID format." });
    }

    if (updateData.code) {
      updateData.code = updateData.code.toUpperCase();
    }

    const updatedDomain = await Domain.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    });

    if (!updatedDomain) {
      return res.status(404).json({ message: "Domain not found." });
    }

    res.status(200).json({
      message: "Domain updated successfully",
      data: updatedDomain,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "Domain with this name or code already exists." });
    }
    console.error("Error updating domain:", error);
    res.status(500).json({ message: "An error occurred while updating the domain." });
  }
};

// DELETE - Delete domain by ID
export const deleteDomain = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid domain ID format." });
    }

    const deletedDomain = await Domain.findByIdAndDelete(id);

    if (!deletedDomain) {
      return res.status(404).json({ message: "Domain not found." });
    }

    res.status(200).json({
      message: "Domain deleted successfully",
      domainId: deletedDomain._id,
    });
  } catch (error) {
    console.error("Error deleting domain:", error);
    res.status(500).json({ message: "An error occurred while deleting the domain." });
  }
};
