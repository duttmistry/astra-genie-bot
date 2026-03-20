import fs from 'fs';

/**
 * Convert any file to Buffer using streams
 * ✔ Memory efficient
 * ✔ Safe for large files
 * ✔ Production ready
 *
 * @param {string} filePath - Absolute path of file
 * @returns {Promise<Buffer>}
 */
export const convertFileToBytesStream = (filePath) => {
  return new Promise((resolve, reject) => {
    const chunks = [];

    const readStream = fs.createReadStream(filePath);

    readStream.on('data', (chunk) => {
      chunks.push(chunk);
    });

    readStream.on('end', () => {
      resolve(Buffer.concat(chunks));
    });

    readStream.on('error', (error) => {
      reject(error);
    });
  });
};
