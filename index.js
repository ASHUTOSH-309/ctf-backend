require('dotenv').config();
const express = require('express');
const { ethers } = require('ethers');

const RPC = process.env.RPC_URL;
const FACTORY = process.env.FACTORY_ADDRESS;
const FLAG = process.env.FLAG || 'CTF{portal_unlocked}';
const PORT = process.env.BACKEND_PORT || 3001;

if (!RPC || !FACTORY) {
  console.error("Set RPC_URL and FACTORY_ADDRESS in .env");
  process.exit(1);
}

const provider = new ethers.JsonRpcProvider(RPC);

const FactoryAbi = [
  "function instanceOf(address) view returns (address)"
];

const ChallengeAbi = [
  "function destinations(string) view returns (address)",
  "function isPortalActive(string) view returns (bool)",
  "function isExpertStandby() view returns (bool)"
];

const factory = new ethers.Contract(FACTORY, FactoryAbi, provider);

const app = express();
app.use(express.json());

/**
 * Rule: A challenge is solved if
 *   - isExpertStandby == true
 *   - AND isPortalActive["KingdomTwo"] == true
 *  - AND isPortalActive["KingdomOne"] == true
 */
async function checkSolved(instance) {
  const contract = new ethers.Contract(instance, ChallengeAbi, provider);
  const standby = await contract.isExpertStandby();
  const active2 = await contract.isPortalActive("KingdomTwo");
  const active1 = await contract.isPortalActive("KingdomOne");
  return standby && active2 && active1;
}

app.get('/flag/:addr', async (req, res) => {
  try {
    const addr = (req.params.addr || '').toLowerCase();
    if (!addr) return res.status(400).json({ error: 'address required' });

    // Get player's instance
    const instance = await factory.instanceOf(addr);
    if (instance === ethers.ZeroAddress) {
      return res.status(404).json({ error: 'No instance found for player' });
    }

    // Check on-chain state
    const solved = await checkSolved(instance);
    if (solved) {
      return res.json({ flag: FLAG, instance });
    } else {
      return res.status(404).json({ error: 'Not solved yet', instance });
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || String(err) });
  }
});

app.listen(PORT, () => {
  console.log(`✅ Backend running on port ${PORT}`);
  console.log('🏭 Factory:', FACTORY);
});
