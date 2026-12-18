import multer from "multer";
import { AppError, AppErrorName } from "../../middlewares/errorHandler.js";

/* Profile photo upload.

The client resizes photos to ~256x256 WebP before uploading, so files are small. They are kept in memory and stored in the user document (User.photo).
The size limit is only a guard against clients that skip the compression. */

export const MAX_PHOTO_SIZE = 200 * 1024; // 200 KB
export const ALLOWED_PHOTO_TYPES = ["image/webp", "image/jpeg", "image/png"];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_SIZE, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (ALLOWED_PHOTO_TYPES.includes(file.mimetype)) return callback(null, true);

    callback(
      new AppError(
        AppErrorName.ValidationError,
        `Unsupported photo format ${file.mimetype}, use WebP, JPEG or PNG`
      )
    );
  },
});

export default upload.single("selectedImage");
