/** The `camera.photo` service: one still photo for a tool, like the Lego Scanner. */
export type CameraPhotoService = {
  /** Asks for the camera, takes one photo as a JPEG `data:` URL and lets the camera go at once. Undefined when the user says no or there is no camera. */
  takePhoto(): Promise<string | undefined>;
};
