const mongoose = require('mongoose');

// A tiny counter collection used to generate sequential bug keys
// (BUG-101, BUG-102, ...). The key is global across all projects on
// purpose: it stays unique everywhere, is simple to generate, and is
// easy to say out loud in a presentation ("check BUG-104").
//
// findOneAndUpdate with $inc is atomic in MongoDB, so two bugs created
// at the same moment can never receive the same number.
const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 100 },
});

const Counter = mongoose.model('Counter', counterSchema);

async function nextBugKey() {
  // Make sure the counter document exists, starting at 100.
  await Counter.updateOne(
    { _id: 'bugKey' },
    { $setOnInsert: { seq: 100 } },
    { upsert: true }
  );
  // Atomic increment: first ever bug gets 101, then 102, and so on.
  const counter = await Counter.findOneAndUpdate(
    { _id: 'bugKey' },
    { $inc: { seq: 1 } },
    { new: true }
  );
  return `BUG-${counter.seq}`;
}

module.exports = { Counter, nextBugKey };
