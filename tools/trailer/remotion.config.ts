import { Config } from '@remotion/cli/config';

// This machine's Chromium; drop this line to let Remotion download its own.
if (process.env.TRAILER_CHROMIUM) Config.setBrowserExecutable(process.env.TRAILER_CHROMIUM);
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(92);
Config.setCrf(20);
Config.setOverwriteOutput(true);
