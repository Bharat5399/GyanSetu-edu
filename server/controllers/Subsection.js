// Import necessary modules
const Section = require("../models/Section")
const SubSection = require("../models/Subsection")
const Course = require("../models/Course")
const {
  uploadImageToCloudinary,
  isFileType,
} = require("../utils/imageUploader")

// Create a new sub-section for a given section
exports.createSubSection = async (req, res) => {
  try {
    // Extract necessary information from the request body
    const { sectionId, title, description } = req.body
    const video = req.files?.video
    if (!isFileType(video, "video")) {
      return res
        .status(400)
        .json({ success: false, message: "Please upload a video file" })
    }

    // Check if all necessary fields are provided
    if (!sectionId || !title || !description || !video) {
      return res
        .status(404)
        .json({ success: false, message: "All Fields are Required" })
    }

    const ownedCourse = await Course.findOne({
      instructor: req.user.id,
      courseContent: sectionId,
    })
    const sectionExists = await Section.exists({ _id: sectionId })
    if (!ownedCourse || !sectionExists) {
      return res
        .status(404)
        .json({ success: false, message: "Section not found" })
    }


    // Upload the video file to Cloudinary
    const uploadDetails = await uploadImageToCloudinary(
      video,
      process.env.FOLDER_NAME
    )
    // Create a new sub-section with the necessary information
    const SubSectionDetails = await SubSection.create({
      title: title,
      timeDuration: `${uploadDetails.duration}`,
      description: description,
      videoUrl: uploadDetails.secure_url,
    })

    // Update the corresponding section with the newly created sub-section
    const updatedSection = await Section.findByIdAndUpdate(
      { _id: sectionId },
      { $push: { subSection: SubSectionDetails._id } },
      { new: true }
    ).populate("subSection")

    // Return the updated section in the response
    return res.status(200).json({ success: true, data: updatedSection })
  } catch (error) {
    // Handle any errors that may occur during the process
    console.error("Lesson creation failed")
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    })
  }
}

exports.updateSubSection = async (req, res) => {
  try {
    const { sectionId, subSectionId, title, description } = req.body
    const ownedCourse = await Course.findOne({
      instructor: req.user.id,
      courseContent: sectionId,
    })
    const ownedSection = await Section.findOne({
      _id: sectionId,
      subSection: subSectionId,
    })
    if (!ownedCourse || !ownedSection) {
      return res
        .status(404)
        .json({ success: false, message: "SubSection not found" })
    }

    const subSection = await SubSection.findById(subSectionId)

    if (!subSection) {
      return res.status(404).json({
        success: false,
        message: "SubSection not found",
      })
    }

    if (title !== undefined) {
      subSection.title = title
    }

    if (description !== undefined) {
      subSection.description = description
    }
    if (req.files && req.files.video !== undefined) {
      const video = req.files.video
      if (!isFileType(video, "video")) {
        return res
          .status(400)
          .json({ success: false, message: "Please upload a video file" })
      }
      const uploadDetails = await uploadImageToCloudinary(
        video,
        process.env.FOLDER_NAME
      )
      subSection.videoUrl = uploadDetails.secure_url
      subSection.timeDuration = `${uploadDetails.duration}`
    }

    await subSection.save()

    // find updated section and return it
    const updatedSection = await Section.findById(sectionId).populate(
      "subSection"
    )


    return res.json({
      success: true,
      message: "Section updated successfully",
      data: updatedSection,
    })
  } catch (error) {
    console.error("Lesson update failed")
    return res.status(500).json({
      success: false,
      message: "An error occurred while updating the section",
    })
  }
}

exports.deleteSubSection = async (req, res) => {
  try {
    const { subSectionId, sectionId } = req.body
    const ownedCourse = await Course.findOne({
      instructor: req.user.id,
      courseContent: sectionId,
    })
    const ownedSection = await Section.findOne({
      _id: sectionId,
      subSection: subSectionId,
    })
    if (!ownedCourse || !ownedSection) {
      return res
        .status(404)
        .json({ success: false, message: "SubSection not found" })
    }

    await Section.findByIdAndUpdate(
      { _id: sectionId },
      {
        $pull: {
          subSection: subSectionId,
        },
      }
    )
    const subSection = await SubSection.findByIdAndDelete({ _id: subSectionId })

    if (!subSection) {
      return res
        .status(404)
        .json({ success: false, message: "SubSection not found" })
    }

    // find updated section and return it
    const updatedSection = await Section.findById(sectionId).populate(
      "subSection"
    )

    return res.json({
      success: true,
      message: "SubSection deleted successfully",
      data: updatedSection,
    })
  } catch (error) {
    console.error("Lesson deletion failed")
    return res.status(500).json({
      success: false,
      message: "An error occurred while deleting the SubSection",
    })
  }
}
