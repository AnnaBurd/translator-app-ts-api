import { RequestHandler } from "express";
import { isValidObjectId } from "mongoose";
import User from "../../models/User.js";
import { AppError, AppErrorName } from "../../middlewares/errorHandler.js";

/* Serve a user's profile photo.

Public on purpose: <img> tags can not send the Bearer token. Photo urls carry a version parameter (?v=<timestamp>) that changes on every upload, so responses can be cached for a long time. */
/**
 * @swagger
 * /api/users/{id}/photo:
 *  get:
 *   description: Get the profile photo of a user (public, cacheable).
 *   tags: [User Profile]
 *   parameters:
 *   - in: path
 *     name: id
 *     required: true
 *     schema:
 *       type: string
 *   responses:
 *    200:
 *     description: Image bytes (WebP, JPEG or PNG).
 *    404:
 *     description: No photo for this user.
 */
export const getUserPhoto: RequestHandler = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id))
      throw new AppError(AppErrorName.ResourceNotFoundError, "Photo not found");

    const user = await User.findOne(
      { _id: id, isDeleted: { $ne: true } },
      { photo: 1 }
    )
      .select("+photo")
      .lean();

    if (!user?.photo?.data)
      throw new AppError(AppErrorName.ResourceNotFoundError, "Photo not found");

    res
      .status(200)
      .set({
        "Content-Type": user.photo.contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
        "Cross-Origin-Resource-Policy": "cross-origin",
        "X-Content-Type-Options": "nosniff",
      })
      .send(Buffer.from(user.photo.data.buffer ?? user.photo.data));
  } catch (error) {
    next(error);
  }
};
