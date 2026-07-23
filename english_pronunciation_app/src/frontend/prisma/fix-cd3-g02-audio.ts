/**
 * FIX CD3 G02 AUDIO - Fetch audio for words in g02 that are NEEDS_REVIEW
 * 
 * These words don't have audio URLs, which prevents the seed script from
 * generating listen_choose questions.
 * 
 * Chạy: npx tsx prisma/fix-cd3-g02-audio.ts
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const WORDS_TO_FIX = [
  "light", "right", "night", "long", "wrong", 
  "none", "lead", "need", "low", "row"
];

async function fetchAudioUrl(word: string): Promise<string | null> {
  try {
    const response = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`
    );
    if (!response.ok) return null;
    
    const data = await response.json();
    if (!Array.isArray(data) || data.length === 0) return null;
    
    // Find British audio
    for (const entry of data) {
      if (entry.phonetics) {
        for (const phonetic of entry.phonetics) {
          if (phonetic.audio && phonetic.audio.includes("-uk")) {
            return phonetic.audio;
          }
        }
      }
    }
    
    // Fallback to any audio
    for (const entry of data) {
      if (entry.phonetics) {
        for (const phonetic of entry.phonetics) {
          if (phonetic.audio) {
            return phonetic.audio;
          }
        }
      }
    }
    
    return null;
  } catch (error) {
    console.error(`Error fetching audio for ${word}:`, error);
    return null;
  }
}

async function main() {
  console.log("🔧 Fixing CD3 G02 audio...\n");
  
  let fixedCount = 0;
  
  for (const word of WORDS_TO_FIX) {
    const wordItem = await prisma.wordItem.findFirst({
      where: { word: word }
    });
    
    if (!wordItem) {
      console.log(`⚠️  ${word}: NOT FOUND`);
      continue;
    }
    
    if (wordItem.audioUrl) {
      console.log(`✅ ${word}: Already has audio`);
      continue;
    }
    
    console.log(`🔄 ${word}: Fetching audio...`);
    const audioUrl = await fetchAudioUrl(word);
    
    if (audioUrl) {
      await prisma.wordItem.update({
        where: { id: wordItem.id },
        data: {
          audioUrl: audioUrl,
          audioSource: "FREE_API",
          status: "ACTIVE"
        }
      });
      console.log(`✅ ${word}: Updated with audio`);
      fixedCount++;
    } else {
      console.log(`❌ ${word}: No audio found`);
    }
  }
  
  console.log(`\n✅ Fixed ${fixedCount}/${WORDS_TO_FIX.length} words`);
}

main()
  .catch((e) => {
    console.error("❌ Error:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
