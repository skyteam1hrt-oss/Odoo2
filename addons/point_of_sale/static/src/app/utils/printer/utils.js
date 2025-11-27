/**
 * Transform a (potentially colored) canvas into a monochrome raster image.
 * We will use Floyd-Steinberg dithering.
 */
export function canvasToRaster(canvas) {
    const imageData = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
    const pixels = imageData.data;
    const width = imageData.width;
    const height = imageData.height;
    const errors = Array.from(Array(width), (_) => Array(height).fill(0));
    const rasterData = new Array(width * height).fill(0);

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            let oldColor, newColor;

            // Compute grayscale level. Those coefficients were found online
            // as R, G and B have different impacts on the darkness
            // perception (e.g. pure blue is darker than red or green).
            const idx = (y * width + x) * 4;
            oldColor = pixels[idx] * 0.299 + pixels[idx + 1] * 0.587 + pixels[idx + 2] * 0.114;

            // Propagate the error from neighbor pixels
            oldColor += errors[x][y];
            oldColor = Math.min(255, Math.max(0, oldColor));

            if (oldColor < 128) {
                // This pixel should be black
                newColor = 0;
                rasterData[y * width + x] = 1;
            } else {
                // This pixel should be white
                newColor = 255;
                rasterData[y * width + x] = 0;
            }

            // Propagate the error to the following pixels, based on
            // Floyd-Steinberg dithering.
            const error = oldColor - newColor;
            if (error) {
                if (x < width - 1) {
                    // Pixel on the right
                    errors[x + 1][y] += (7 / 16) * error;
                }
                if (x > 0 && y < height - 1) {
                    // Pixel on the bottom left
                    errors[x - 1][y + 1] += (3 / 16) * error;
                }
                if (y < height - 1) {
                    // Pixel below
                    errors[x][y + 1] += (5 / 16) * error;
                }
                if (x < width - 1 && y < height - 1) {
                    // Pixel on the bottom right
                    errors[x + 1][y + 1] += (1 / 16) * error;
                }
            }
        }
    }

    return rasterData.join("");
}

/**
 * Base 64 encode a raster image
 */
export function encodeRaster(rasterData) {
    let encodedData = "";
    for (let i = 0; i < rasterData.length; i += 8) {
        const sub = rasterData.substr(i, 8);
        encodedData += String.fromCharCode(parseInt(sub, 2));
    }
    return btoa(encodedData);
}
