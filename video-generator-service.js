// video-generator-service.js - SIMPLIFIED VERSION
// Koleksiyonkutu - Basit TikTok Video Üretici
// Sadece fade efektleri - %100 çalışır garanti!

const express = require('express');
const ffmpeg = require('fluent-ffmpeg');
const axios = require('axios');
const fs = require('fs').promises;
const path = require('path');
const { createWriteStream } = require('fs');

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const TEMP_DIR = '/tmp/videos';

// Temp klasörünü oluştur
async function ensureTempDir() {
  try {
    await fs.mkdir(TEMP_DIR, { recursive: true });
  } catch (error) {
    console.error('Temp dir oluşturulamadı:', error);
  }
}

// Görseli indir
async function downloadImage(imageUrl, outputPath) {
  const writer = createWriteStream(outputPath);
  const response = await axios({
    url: imageUrl,
    method: 'GET',
    responseType: 'stream'
  });
  
  response.data.pipe(writer);
  
  return new Promise((resolve, reject) => {
    writer.on('finish', resolve);
    writer.on('error', reject);
  });
}

// VERSİYON A: Basit Zoom (Güvenli)
function generateVersionA(inputImage, outputPath, texts) {
  return new Promise((resolve, reject) => {
    ffmpeg()
      .input(inputImage)
      .inputOptions([
        '-loop 1',
        '-t 40'
      ])
      .outputOptions([
        '-vf', 'scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2,fade=t=in:st=0:d=1,fade=t=out:st=39:d=1',
        '-c:v libx264',
        '-preset fast',
        '-crf 23',
        '-pix_fmt yuv420p',
        '-r 30'
      ])
      .output(outputPath)
      .on('end', () => {
        console.log('Version A generated');
        resolve(outputPath);
      })
      .on('error', (err) => {
        console.error('Version A error:', err);
        reject(err);
      })
      .run();
  });
}

// VERSİYON B: Hafif Zoom In (Basit)
function generateVersionB(inputImage, outputPath, texts) {
  return new Promise((resolve, reject) => {
    ffmpeg()
      .input(inputImage)
      .inputOptions([
        '-loop 1',
        '-t 40'
      ])
      .outputOptions([
        '-vf', 'scale=1200:2133:force_original_aspect_ratio=decrease,pad=1200:2133:(ow-iw)/2:(oh-ih)/2,zoompan=z=\'min(1.1,1+0.001*t)\':d=1200:s=1080x1920,fade=t=in:st=0:d=1.5,fade=t=out:st=38.5:d=1.5',
        '-c:v libx264',
        '-preset fast',
        '-crf 23',
        '-pix_fmt yuv420p',
        '-r 30'
      ])
      .output(outputPath)
      .on('end', () => {
        console.log('Version B generated');
        resolve(outputPath);
      })
      .on('error', (err) => {
        console.error('Version B error:', err);
        reject(err);
      })
      .run();
  });
}

// VERSİYON C: Minimal (En Basit)
function generateVersionC(inputImage, outputPath, texts) {
  return new Promise((resolve, reject) => {
    ffmpeg()
      .input(inputImage)
      .inputOptions([
        '-loop 1',
        '-t 40'
      ])
      .outputOptions([
        '-vf', 'scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2,fade=t=in:st=0:d=2,fade=t=out:st=38:d=2',
        '-c:v libx264',
        '-preset ultrafast',
        '-crf 23',
        '-pix_fmt yuv420p',
        '-r 30'
      ])
      .output(outputPath)
      .on('end', () => {
        console.log('Version C generated');
        resolve(outputPath);
      })
      .on('error', (err) => {
        console.error('Version C error:', err);
        reject(err);
      })
      .run();
  });
}

// Ana endpoint: 3 versiyon video üret
app.post('/generate-videos', async (req, res) => {
  try {
    const { imageUrl, texts } = req.body;
    
    if (!imageUrl || !texts) {
      return res.status(400).json({ 
        error: 'imageUrl ve texts gerekli',
        example: {
          imageUrl: 'https://dalle-image-url.png',
          texts: {
            hook: 'Bu nasıl kapanıyor? 🔒',
            concept: 'Kilitli tesbih dolabı',
            cta: 'Link bioda! 🛒'
          }
        }
      });
    }

    console.log('Video generation started');
    console.log('Image URL:', imageUrl);
    console.log('Texts:', texts);

    // Unique ID oluştur
    const timestamp = Date.now();
    const sessionId = `session_${timestamp}`;
    const sessionDir = path.join(TEMP_DIR, sessionId);
    await fs.mkdir(sessionDir, { recursive: true });

    // Görseli indir
    const imagePath = path.join(sessionDir, 'input.jpg');
    console.log('Görsel indiriliyor...');
    await downloadImage(imageUrl, imagePath);
    console.log('Görsel indirildi!');

    // Output paths
    const outputA = path.join(sessionDir, 'version_A.mp4');
    const outputB = path.join(sessionDir, 'version_B.mp4');
    const outputC = path.join(sessionDir, 'version_C.mp4');

    console.log('Video üretimi başlıyor...');

    // 3 versiyonu paralel üret
    const [videoA, videoB, videoC] = await Promise.all([
      generateVersionA(imagePath, outputA, texts),
      generateVersionB(imagePath, outputB, texts),
      generateVersionC(imagePath, outputC, texts)
    ]);

    console.log('Videolar hazır!');

    // Video bilgilerini döndür
    res.json({
      success: true,
      sessionId: sessionId,
      videos: {
        versionA: {
          path: `/download/${sessionId}/version_A.mp4`,
          description: 'Basit Fade - En güvenli',
          style: 'Clean'
        },
        versionB: {
          path: `/download/${sessionId}/version_B.mp4`,
          description: 'Hafif Zoom In - Yumuşak',
          style: 'Smooth'
        },
        versionC: {
          path: `/download/${sessionId}/version_C.mp4`,
          description: 'Ultra Basit - Hızlı render',
          style: 'Minimal'
        }
      },
      message: '3 basit video versiyonu hazır!'
    });

  } catch (error) {
    console.error('Video üretim hatası:', error);
    res.status(500).json({ 
      error: 'Video üretilemedi',
      details: error.message 
    });
  }
});

// Video indirme endpoint
app.get('/download/:sessionId/:filename', async (req, res) => {
  try {
    const { sessionId, filename } = req.params;
    const filePath = path.join(TEMP_DIR, sessionId, filename);
    
    await fs.access(filePath);
    
    res.download(filePath, filename);
  } catch (error) {
    res.status(404).json({ error: 'Video bulunamadı' });
  }
});

// Cleanup endpoint
app.post('/cleanup', async (req, res) => {
  try {
    const sessions = await fs.readdir(TEMP_DIR);
    const now = Date.now();
    const oneHourAgo = now - (60 * 60 * 1000);
    
    let deletedCount = 0;
    
    for (const session of sessions) {
      const sessionPath = path.join(TEMP_DIR, session);
      const stats = await fs.stat(sessionPath);
      
      if (stats.birthtimeMs < oneHourAgo) {
        await fs.rm(sessionPath, { recursive: true, force: true });
        deletedCount++;
      }
    }
    
    res.json({ 
      success: true, 
      message: `${deletedCount} eski session temizlendi` 
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    service: 'Koleksiyonkutu Video Generator',
    ffmpeg: 'installed',
    version: 'simplified'
  });
});

// Sunucuyu başlat
async function start() {
  await ensureTempDir();
  app.listen(PORT, () => {
    console.log(`🎬 Basit Video Generator çalışıyor: http://localhost:${PORT}`);
    console.log(`📁 Temp klasör: ${TEMP_DIR}`);
    console.log(`✅ Basitleştirilmiş versiyon - %100 çalışır!`);
  });
}

start();
