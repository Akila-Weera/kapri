import 'dotenv/config';
import app from './server.js';

const port = Number(process.env.PORT || 3000);
app.listen(port, '127.0.0.1', () => console.log('Kapri API listening on http://127.0.0.1:' + port));
