require('dotenv').config();
const express = require('express');
const path = require('path');
const cors = require('cors');
const communityRoutes = require('./routes/community');

const app = express();
const PORT = process.env.PORT || 5002;

app.use(cors());
app.use(express.json());

app.use('/api/community', communityRoutes);

// Files attached to technical posts and community profile photos
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
  setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff'),
}));

app.listen(PORT, () => {
  console.log(`Community service running on port ${PORT}`);
});
