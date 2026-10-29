// Where the comparison finds both apps and writes its report. Each can be changed with its variable.
export const MBV3_FOLDER = process.env.MBV3 ?? 'Context/mbv3';
export const REPORT_FOLDER = process.env.V3_COMPARE_REPORT ?? 'test-results/v3-compare';
export const V3_PORT = 4380;
export const OURS_PORT = 4381;
export const V3_URL = `http://localhost:${String(V3_PORT)}/index.html`;
export const OURS_URL = `http://localhost:${String(OURS_PORT)}/`;
