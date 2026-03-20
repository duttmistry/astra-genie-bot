/**
 * Mock for pg-copy-streams (used by s3-import.controller, uploadDeltaDataGbq.crons, etc.).
 * Provides default export with from() and named export to() for COPY streams.
 */
const streamStub = () => ({
  on: () => {},
  write: () => {},
  end: () => {},
  pipe: () => {},
});

export function to() {
  return streamStub();
}

export default {
  from: streamStub,
  to,
};
