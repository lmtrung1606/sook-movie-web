// Đồng bộ Uint8Array trong Jest VM với Buffer của Node.js cho BSON v7 / MongoDB Driver v7.9+
globalThis.Uint8Array = Object.getPrototypeOf(Buffer.prototype).constructor;
