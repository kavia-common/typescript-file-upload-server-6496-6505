#!/bin/bash
cd /home/kavia/workspace/code-generation/typescript-file-upload-server-6496-6505/file_upload_frontend
npm run build
EXIT_CODE=$?
if [ $EXIT_CODE -ne 0 ]; then
   exit 1
fi

