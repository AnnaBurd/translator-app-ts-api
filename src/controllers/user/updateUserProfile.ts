import { RequestHandler } from "express";
import User from "../../models/User.js";
import { AppError, AppErrorName } from "../../middlewares/errorHandler.js";
import logger from "../../utils/logger.js";


/**
 * @swagger
 * /api/users/profile:
 *  post:
 *   description: Update user profile information (email / password / photo / name).
 *   tags: [User Profile]
 *   security:
 *   - bearerAuth: []
 *   requestBody:
 *    required: true
 *    content:
 *      multipart/form-data:
 *        schema:
 *          type: object
 *          properties:
 *            firstName:
 *              type: string
 *              example: John
 *            lastName:
 *              type: string
 *              example: Doe
 *            newEmail:
 *              type: string
 *              example: newemail@mail.com
 *              format: email
 *            currentPassword:
 *              type: string
 *              example: password123
 *              description: required if newPassword is provided
 *            newPassword:
 *              type: string
 *              example: newpassword123
 *            file:
 *              type: blob
 *              description: user profile photo (WebP, JPEG or PNG), < 200 KB - the client resizes it to 256x256 first
 *   responses:
 *    200:
 *     description: Successfully updated user profile data.
 *     content:
 *      application/json:
 *        schema:
 *          type: object
 *          properties:
 *            status:
 *              type: string
 *              example: success
 *            data:
 *              type: object
 *              properties:
 *                user:
 *                  type: object
 *                  properties:
 *                    email:
 *                      type: string
 *                      example: example@mail.com
 *                      format: email
 *                    firstName:
 *                      type: string
 *                      example: John
 *                    lastName:
 *                      type: string
 *                      example: Doe
 *                    photoUrl:
 *                      type: string
 *                      example: /api/users/64dc722a9de77c22837c858c/photo?v=1692088832803
 */

export const updateUserProfile: RequestHandler = async (req, res, next) => {
  try {
    logger.verbose(
      `Updating user profile for signed in user: ${req.currentUserId}`
    );

    // Get user input from the request body
    const { firstName, lastName, newEmail, currentPassword, newPassword } =
      req.body;

    const photo = req.file; // blob object - handled by multer middleware

    // Get current user data
    const currentUser = await User.findById(req.currentUserId);
    if (!currentUser)
      throw new AppError(AppErrorName.AuthenticationError, "User not found");

    // Update name
    if (firstName) currentUser.firstName = firstName;
    if (lastName) currentUser.lastName = lastName;

    // Update email, not-unique emails are not accepted by the database
    if (newEmail) currentUser.email = newEmail;

    // Update user password, but first check if current password is provided and correct
    if (currentPassword && newPassword) {
      const currentPasswordValid = await currentUser.isCorrectPassword(
        currentPassword
      );
      if (!currentPasswordValid)
        throw new AppError(
          AppErrorName.AuthenticationError,
          "Could not update password, current password is incorrect"
        );
      currentUser.password = newPassword; // password is hashed in the pre save mongoose middleware
    }

    // Update user profile photo (stored in the user document, served by GET /api/users/:id/photo)
    if (photo) {
      currentUser.photo = {
        data: photo.buffer,
        contentType: photo.mimetype,
        updatedAt: new Date(),
      };
      // The version parameter busts browser caches when the photo changes
      currentUser.photoUrl = `/api/users/${currentUser._id}/photo?v=${Date.now()}`;
    }

    // Apply all changes
    await currentUser.save();

    // Send response back to client
    res.status(200).json({
      status: "success",
      data: {
        user: {
          email: currentUser.email,
          firstName: currentUser.firstName,
          lastName: currentUser.lastName,
          photoUrl: currentUser.photoUrl,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};
