import { createApp } from "./app.js";
import { getConfig } from "./config.js";
import { logger } from "./logger.js";

const config = getConfig(); // dừng ngay nếu thiếu DATABASE_URL / JWT_SECRET

// Express 5 truyền lỗi listen (vd. cổng đã bị chiếm) vào callback thay vì ném ra.
const onListen = (err?: Error) => {
  if (err) {
    logger.error(`Không mở được cổng ${config.port}`, err);
    process.exit(1);
  }
  logger.info(`CoffeePOS API chạy tại http://${config.host ?? "localhost"}:${config.port}`);
};
const app = createApp();
if (config.host) app.listen(config.port, config.host, onListen);
else app.listen(config.port, onListen);
