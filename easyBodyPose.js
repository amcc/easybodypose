// Run startBodyPose() in setup to load the model and start detection.

const initialValues = { x: -10000, y: -10000, confidence: 0 };

const bodyPartNames = [
  "nose", "left_eye", "right_eye", "left_ear", "right_ear",
  "left_shoulder", "right_shoulder", "left_elbow", "right_elbow",
  "left_wrist", "right_wrist", "left_hip", "right_hip",
  "left_knee", "right_knee", "left_ankle", "right_ankle",
];

const createEmptyBox = () => ({ xMin: 0, xMax: 0, yMin: 0, yMax: 0, width: 0, height: 0 });
const createInitialKeypoints = () => bodyPartNames.map((name) => ({ ...initialValues, name }));
const toCamelCase = (name) => name.replace(/_([a-z])/g, (_, c) => c.toUpperCase());

// Public globals for p5.js sketches (all pre-initialized so draw() never crashes)
let bodyPose;
let poses = [];
let score = 0;
let keypoints = createInitialKeypoints();
let person = {
  confidence: 0,
  box: createEmptyBox(),
  ...Object.fromEntries(bodyPartNames.map((part) => [part, { ...initialValues }])),
};

// Internal state
let imageInput = false;
let input;
let bodyPoseVideo;
let flipped = false;

// Sync simple global variables (noseX, noseY, leftEyeX, etc.) onto window/globalThis
function syncSimpleVariables() {
  for (const part of bodyPartNames) {
    const base = toCamelCase(part);
    globalThis[base + "X"] = person[part].x;
    globalThis[base + "Y"] = person[part].y;
  }
}

// Pre-fill all simple X/Y globals immediately on script load
syncSimpleVariables();

async function startBodyPose(videoOrImage, model = "MoveNet", options = {}) {
  const isPlainOptions =
    videoOrImage && typeof videoOrImage === "object" && !videoOrImage.elt && !videoOrImage.canvas &&
    !(typeof HTMLElement !== "undefined" && videoOrImage instanceof HTMLElement);

  if (isPlainOptions) {
    options = videoOrImage;
    videoOrImage = null;
    model = "MoveNet";
  } else if (typeof model !== "string") {
    options = model || {};
    model = "MoveNet";
  }

  const requestedFlip = options.flipped ?? options.flipHorizontal ?? false;

  // Strip flipped flags before passing to ml5 so coordinates are never double-flipped
  const { flipped: _f, flipHorizontal: _fh, ...ml5Options } = options;

  bodyPose = await ml5.bodyPose(model, ml5Options, () => {
    console.log(`🤖 BodyPose model loaded! Using ${model} model.`);
  });

  input = videoOrImage;
  if (!input) {
    bodyPoseVideo = createCapture(VIDEO, { flipped: requestedFlip });
    bodyPoseVideo.size(width, height);
    bodyPoseVideo.hide();
    input = bodyPoseVideo;
    imageInput = false;
  } else {
    imageInput = !input.elt || input.elt.nodeName !== "VIDEO";
  }

  // ml5@1.4+ already flips coordinates when p5's video.flipped is true,
  // so only flip manually when flipped was requested on an unflipped input
  flipped = requestedFlip && !input?.flipped;

  // Start detecting poses in either a static image or live video
  if (imageInput) {
    bodyPose.detect(input, gotPoses);
  } else {
    bodyPose.detectStart(input, gotPoses);
  }

  logMessage();
}

function gotPoses(results) {
  poses = flipped ? results.map(flipPoseHorizontally) : results;
  if (poses.length > 0) {
    addProps(poses[0]);
  } else {
    resetPoseValues();
  }
}

function flipPointHorizontally(point) {
  return { ...point, x: width - point.x };
}

function flipPoseHorizontally(pose) {
  const flippedPose = { ...pose };

  if (Array.isArray(pose.keypoints)) {
    flippedPose.keypoints = pose.keypoints.map(flipPointHorizontally);
  }

  for (const part in pose) {
    if (
      Object.hasOwn(pose, part) &&
      part !== "keypoints" &&
      part !== "box" &&
      typeof pose[part]?.x === "number"
    ) {
      flippedPose[part] = flipPointHorizontally(pose[part]);
    }
  }

  if (pose.box) {
    flippedPose.box = {
      ...pose.box,
      xMin: width - pose.box.xMax,
      xMax: width - pose.box.xMin,
    };
  }

  return flippedPose;
}

function addProps(obj) {
  for (const key in obj) {
    if (!Object.hasOwn(obj, key)) continue;
    if (key === "score") score = obj[key];
    else if (key === "keypoints") keypoints = obj[key];
    else person[key] = obj[key];
  }
  syncSimpleVariables();
}

function resetPoseValues() {
  score = 0;
  keypoints = createInitialKeypoints();
  person.confidence = 0;
  person.box = createEmptyBox();
  for (const part of bodyPartNames) {
    person[part] = { ...initialValues };
  }
  syncSimpleVariables();
}

function logMessage() {
  console.log(`
🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀
EasyBodyPose allows you to use ML5JS BodyPose
easily without extra code.

Instructions and more information:
↳ https://github.com/amcc/easybodypose
🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀
`);
}
