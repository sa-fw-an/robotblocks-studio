/** The `camera.photo` service: one still photo for a tool, like the Lego Scanner. */
export type CameraPhotoService = {
  /** Asks for the camera, takes one photo as a JPEG `data:` URL and lets the camera go at once. Undefined when the user says no or there is no camera. */
  takePhoto(): Promise<string | undefined>;
};

/** Where the live camera is: off, asking the user, showing live video, or refused by the user. */
export type CameraStreamState = 'off' | 'asking' | 'live' | 'refused';

/** The `camera.stream` service: live video for a tool to show and read, like the Lego Scanner's live camera. */
export type CameraStreamService = {
  /** Asks for the camera on the user's click and gives its live video. Undefined when the user says no or there is no camera. */
  start(): Promise<MediaStream | undefined>;
  /** Stops the live video, so the camera's light goes off. */
  stop(): void;
  /** Where the live camera is now. */
  state: () => CameraStreamState;
  /** Calls `onChange` each time the state changes; gives back a function that stops listening. */
  listen: (onChange: () => void) => () => void;
};
