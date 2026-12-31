let lineCounter = 0;

export const nextLineId = () => Date.now() * 1000 + (lineCounter++ % 1000);
