# Fonts for laboratory result PDFs

`Geist-Regular.ttf` (Geist by Vercel, SIL Open Font License 1.1) is copied from Next.js
(`next/dist/compiled/@vercel/og/Geist-Regular.ttf`). It covers č, ć, š, ž and đ; characters it lacks (e.g. β)
are replaced when the PDF is written (`src/lib/lab/result-document.ts`).
