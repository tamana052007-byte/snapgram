const filterSuggestions = {
  nature: ['forest', 'bloom', 'soft'],
  golden: ['golden', 'warm', 'glow'],
  cool: ['cobalt', 'cool', 'dusk'],
  muted: ['porcelain', 'matte', 'mono'],
  vibrant: ['vivid', 'rose', 'bloom'],
  moody: ['noir', 'cinema', 'film']
};

const songMoods = {
  nature: ['nature', 'calm'],
  golden: ['warm', 'romantic'],
  cool: ['focus', 'dreamy'],
  muted: ['calm', 'focus'],
  vibrant: ['upbeat', 'playful'],
  moody: ['cinematic', 'dreamy']
};

const loadImage = (source) => new Promise((resolve, reject) => {
  const image = new Image();
  const objectUrl = source instanceof Blob ? URL.createObjectURL(source) : '';
  image.crossOrigin = 'anonymous';
  image.onload = () => resolve({ image, objectUrl });
  image.onerror = () => {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    reject(new Error('Could not read the image. Upload it from your device for private suggestions.'));
  };
  image.src = objectUrl || source;
});

export async function analyzeImage(source) {
  let objectUrl = '';
  try {
    const loaded = await loadImage(source);
    const { image } = loaded;
    objectUrl = loaded.objectUrl;
    const canvas = document.createElement('canvas');
    canvas.width = 48;
    canvas.height = 48;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Image analysis is not available in this browser.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    let pixels;
    try {
      pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    } catch (error) {
      if (error.name === 'SecurityError') {
        throw new Error('This image host blocks private analysis. Upload the image from your device instead.');
      }
      throw error;
    }
    let brightness = 0;
    let saturation = 0;
    let greenPixels = 0;
    let warmPixels = 0;
    let bluePixels = 0;

    for (let index = 0; index < pixels.length; index += 4) {
      const red = pixels[index] / 255;
      const green = pixels[index + 1] / 255;
      const blue = pixels[index + 2] / 255;
      const maximum = Math.max(red, green, blue);
      const minimum = Math.min(red, green, blue);
      brightness += (red * 0.299) + (green * 0.587) + (blue * 0.114);
      saturation += maximum ? (maximum - minimum) / maximum : 0;
      if (green > red * 1.08 && green > blue * 0.92 && green > 0.2) greenPixels += 1;
      if (red > blue * 1.12 && red > green * 1.02) warmPixels += 1;
      if (blue > red * 1.1 && blue > green * 1.03) bluePixels += 1;
    }

    const count = pixels.length / 4;
    const averageBrightness = brightness / count;
    const averageSaturation = saturation / count;
    const greenRatio = greenPixels / count;
    const warmRatio = warmPixels / count;
    const blueRatio = bluePixels / count;
    const mood = averageBrightness < 0.23
      ? 'moody'
      : greenRatio > 0.28
        ? 'nature'
        : warmRatio > 0.34
          ? 'golden'
          : blueRatio > 0.32
            ? 'cool'
            : averageSaturation < 0.17
              ? 'muted'
              : averageSaturation > 0.48
                ? 'vibrant'
                : 'golden';

    return {
      mood,
      label: `${mood[0].toUpperCase()}${mood.slice(1)} tones`,
      filterSuggestions: filterSuggestions[mood],
      songMoods: songMoods[mood]
    };
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}
