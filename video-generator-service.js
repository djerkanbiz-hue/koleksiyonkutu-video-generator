// video-generator-single.js - TEK VİDEO VERSİYONU
// Koleksiyonkutu - Minimal Bellek Kullanımı
// Sadece 1 basit video üretir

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
    responseType: 'stream',
    timeout: 30000
  });
  
  response.data.pipe(writer);
  
  return new Promise((resolve, reject) => {
    writer.on('finish', resolve);
    writer.on('error', reject);
  });
}

// TEK BASİT VİDEO - Ultra minimal
function generateSimpleVideo(inputImage, outputPath, texts) {
  return new Promise((resolve, reject) => {
    console.log('Video üretimi başlıyor...');
    console.log('Input:', inputImage);
    console.log('Output:', outputPath);
    
    ffmpeg()
      .input(inputImage)
      .inputOptions([
        '-loop 1',
        '-t 40'
      ])
      .outputOptions([
        // Ultra basit: Sadece resize + fade
        '-vf', 'scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black,fade=t=in:st=0:d=1.5,fade=t=out:st=38.5:d=1.5',
        '-c:v libx264',
        '-preset ultrafast', // En hızlı, en az işlem
        '-crf 28', // Düşük kalite = az bellek
        '-pix_fmt yuv420p',
        '-r 30',
        '-movflags +faststart'
      ])
      .output(outputPath)
      .on('start', (cmd) => {
        console.log('FFmpeg komutu:', cmd);
      })
      .on('progress', (progress) => {
        console.log('İlerleme:', progress.percent ? progress.percent.toFixed(2) + '%' : 'N/A');
      })
      .on('end', () => {
        console.log('✅ Video oluşturuldu!');
        resolve(outputPath);
      })
      .on('error', (err) => {
        console.error('❌ FFmpeg hatası:', err.message);
        reject(err);
      })
      .run();
  });
}

// Ana endpoint: TEK video üret
app.post('/generate-videos', async (req, res) => {
  try {
    console.log('=== YENİ İSTEK GELDİ ===');
    console.log('Body:', JSON.stringify(req.body, null, 2));
    
    const { imageUrl, texts } = req.body;
    
    if (!imageUrl) {
      console.error('ERROR: imageUrl yok!');
      return res.status(400).json({ 
        error: 'imageUrl gerekli',
        example: {
          imageUrl: 'https://example.com/image.jpg',
          texts: {
            hook: 'Hook metni',
            concept: 'Konsept',
            cta: 'CTA'
          }
        }
      });
    }

    console.log('✅ Validation OK!');
    console.log('Image URL:', imageUrl);

    // Unique ID oluştur
    const timestamp = Date.now();
    const sessionId = `session_${timestamp}`;
    const sessionDir = path.join(TEMP_DIR, sessionId);
    await fs.mkdir(sessionDir, { recursive: true });

    // Görseli indir
    const imagePath = path.join(sessionDir, 'input.jpg');
    console.log('📥 Görsel indiriliyor...');
    await downloadImage(imageUrl, imagePath);
    console.log('✅ Görsel indirildi!');

    // Video output path
    const outputVideo = path.join(sessionDir, 'video.mp4');

    console.log('🎬 Video üretimi başlıyor...');

    // TEK video üret
    await generateSimpleVideo(imagePath, outputVideo, texts);

    console.log('✅ Video hazır!');

    // Video bilgilerini döndür
    res.json({
      success: true,
      sessionId: sessionId,
      video: {
        path: `/download/${sessionId}/video.mp4`,
        description: 'Basit fade efektli video',
        style: 'Minimal'
      },
      message: 'Video hazır! Tek versiyon, düşük bellek kullanımı.'
    });

  } catch (error) {
    console.error('❌ Video üretim hatası:', error);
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
    version: 'single-video',
    memory: 'optimized'
  });
});

// Sunucuyu başlat
async function start() {
  await ensureTempDir();
  app.listen(PORT, () => {
    console.log(`🎬 TEK Video Generator çalışıyor: http://localhost:${PORT}`);
    console.log(`📁 Temp klasör: ${TEMP_DIR}`);
    console.log(`✅ Tek video versiyon - Minimal bellek!`);
  });
}

start();
