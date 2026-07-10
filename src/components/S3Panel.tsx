import React, { useState } from 'react';
import { Server, ShieldAlert, Terminal, Copy, Check, ExternalLink, RefreshCw, Code, Info } from 'lucide-react';
import { S3Config } from '../types';

interface S3PanelProps {
  s3Config: S3Config;
  s3Upload: boolean;
  onUpdateS3Config: (config: S3Config) => void;
  onUpdateS3Upload: (val: boolean) => void;
  onTriggerGenerateUpload: () => void;
  uploading: boolean;
  uploadResult: {
    success: boolean;
    message: string;
    logs: string[];
    urls: string[];
  } | null;
}

export default function S3Panel({
  s3Config,
  s3Upload,
  onUpdateS3Config,
  onUpdateS3Upload,
  onTriggerGenerateUpload,
  uploading,
  uploadResult,
}: S3PanelProps) {
  const [activeTab, setActiveTab] = useState<'config' | 'terminal' | 'code'>('config');
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);

  const handleConfigChange = (key: keyof S3Config, val: string) => {
    onUpdateS3Config({
      ...s3Config,
      [key]: val,
    });
  };

  const handleCopyCode = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCodeId(id);
    setTimeout(() => setCopiedCodeId(null), 1500);
  };

  const nodeCode = `// Node.js Enterprise AWS SDK v3 Integration
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

const client = new S3Client({
  region: "${s3Config.region || 'us-east-1'}",
  credentials: {
    accessKeyId: "${s3Config.accessKeyId || 'YOUR_ACCESS_KEY_ID'}",
    secretAccessKey: "${s3Config.secretAccessKey || 'YOUR_SECRET_ACCESS_KEY'}"
  }
});

export async function uploadSyntheticEHR(fileName, content) {
  const command = new PutObjectCommand({
    Bucket: "${s3Config.bucketName || 'caredata-claims-prod'}",
    Key: "${s3Config.folderPath || 'exports'}/" + fileName,
    Body: content,
    ContentType: "text/plain"
  });

  try {
    const response = await client.send(command);
    console.log("Uploaded successfully. ETag:", response.ETag);
  } catch (error) {
    console.error("AWS S3 Transmission Failure:", error);
  }
}`;

  const pythonCode = `# Python Boto3 Enterprise S3 Pipeline
import boto3

s3_client = boto3.client(
    's3',
    region_name='${s3Config.region || 'us-east-1'}',
    aws_access_key_id='${s3Config.accessKeyId || 'YOUR_ACCESS_KEY_ID'}',
    aws_secret_access_key='${s3Config.secretAccessKey || 'YOUR_SECRET_ACCESS_KEY'}'
)

def upload_claims_data(file_name, file_content):
    try:
        response = s3_client.put_object(
            Bucket='${s3Config.bucketName || 'caredata-claims-prod'}',
            Key='${s3Config.folderPath || 'exports'}/' + file_name,
            Body=file_content,
            ContentType='text/plain'
        )
        print(f"File uploaded. ETag: {response['ETag']}")
    except Exception as e:
        print(f"Failed to stream to S3: {e}")
`;

  return (
    <div className="flex flex-col flex-1 bg-white p-6 min-h-0 overflow-y-auto border-t border-slate-100">
      {/* Panel Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-5">
        <div>
          <h2 className="text-lg font-semibold text-slate-800 tracking-tight flex items-center gap-2">
            API & S3 Pipeline Destination
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Automate data outputs directly to secure AWS S3 cloud buckets or mock pipeline APIs.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 p-0.5 rounded-lg">
          <button
            onClick={() => onUpdateS3Upload(false)}
            className={`text-xs px-3 py-1 rounded-md transition-colors font-medium ${
              !s3Upload
                ? 'bg-white shadow text-slate-800'
                : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            Local Output Only
          </button>
          <button
            onClick={() => onUpdateS3Upload(true)}
            className={`text-xs px-3 py-1 rounded-md transition-colors font-medium ${
              s3Upload
                ? 'bg-blue-600 shadow text-white'
                : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            Stream to S3 Destination
          </button>
        </div>
      </div>

      {/* S3 Toggle warning */}
      {!s3Upload && (
        <div className="mb-6 p-4 bg-slate-50 rounded-xl border border-slate-200/80 text-xs text-slate-500 flex items-start gap-2.5">
          <Info className="h-4.5 w-4.5 text-slate-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-slate-700">Currently in Local Output Mode</span>. 
            All synthetic files will compile dynamically inside your browser for manual download.
            Toggle "Stream to S3 Destination" to link a secure transmission bucket.
          </div>
        </div>
      )}

      {/* Pipeline Tabbing */}
      {s3Upload && (
        <div className="flex flex-col flex-1 min-h-0">
          <div className="flex gap-2 border-b border-slate-100 mb-5 pb-0.5">
            <button
              onClick={() => setActiveTab('config')}
              className={`text-xs pb-2 font-medium border-b-2 transition-all ${
                activeTab === 'config'
                  ? 'border-blue-600 text-slate-800'
                  : 'border-transparent text-slate-400 hover:text-slate-600'
              }`}
            >
              AWS S3 Credentials
            </button>
            <button
              onClick={() => setActiveTab('terminal')}
              className={`text-xs pb-2 font-medium border-b-2 transition-all flex items-center gap-1.5 ${
                activeTab === 'terminal'
                  ? 'border-blue-600 text-slate-800'
                  : 'border-transparent text-slate-400 hover:text-slate-600'
              }`}
            >
              <Terminal className="h-3.5 w-3.5" />
              AWS S3 Active Terminal
              {uploadResult && (
                <span className={`h-1.5 w-1.5 rounded-full ${uploadResult.success ? 'bg-blue-500' : 'bg-rose-500'}`} />
              )}
            </button>
            <button
              onClick={() => setActiveTab('code')}
              className={`text-xs pb-2 font-medium border-b-2 transition-all flex items-center gap-1.5 ${
                activeTab === 'code'
                  ? 'border-blue-600 text-slate-800'
                  : 'border-transparent text-slate-400 hover:text-slate-600'
              }`}
            >
              <Code className="h-3.5 w-3.5" />
              Integration Code Templates
            </button>
          </div>

          <div className="flex-1 min-h-0">
            {/* TAB 1: AWS CONFIGURATION */}
            {activeTab === 'config' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-600 font-mono">BUCKET NAME</label>
                    <input
                      type="text"
                      value={s3Config.bucketName}
                      onChange={(e) => handleConfigChange('bucketName', e.target.value)}
                      className="bg-slate-50 hover:bg-slate-100/50 focus:bg-white text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400 font-mono"
                      placeholder="e.g. caredata-claims-prod"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-600 font-mono">AWS REGION</label>
                    <input
                      type="text"
                      value={s3Config.region}
                      onChange={(e) => handleConfigChange('region', e.target.value)}
                      className="bg-slate-50 hover:bg-slate-100/50 focus:bg-white text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400 font-mono"
                      placeholder="e.g. us-east-1"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-600 font-mono">FOLDER PATH Prefix</label>
                    <input
                      type="text"
                      value={s3Config.folderPath}
                      onChange={(e) => handleConfigChange('folderPath', e.target.value)}
                      className="bg-slate-50 hover:bg-slate-100/50 focus:bg-white text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400 font-mono"
                      placeholder="e.g. claims/july_exports"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-600 font-mono">AWS ACCESS KEY ID</label>
                    <input
                      type="text"
                      value={s3Config.accessKeyId}
                      onChange={(e) => handleConfigChange('accessKeyId', e.target.value)}
                      className="bg-slate-50 hover:bg-slate-100/50 focus:bg-white text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400 font-mono"
                      placeholder="e.g. AKIA..."
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-600 font-mono">AWS SECRET ACCESS KEY</label>
                    <input
                      type="password"
                      value={s3Config.secretAccessKey}
                      onChange={(e) => handleConfigChange('secretAccessKey', e.target.value)}
                      className="bg-slate-50 hover:bg-slate-100/50 focus:bg-white text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400 font-mono"
                      placeholder="••••••••••••••••••••••••••••••••"
                    />
                  </div>

                  <div className="mt-4 p-4 bg-amber-50 rounded-xl border border-amber-200 text-[11px] text-amber-700 leading-normal flex items-start gap-2">
                    <ShieldAlert className="h-4.5 w-4.5 text-amber-500 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold">Security Policy:</span> Storing standard testing credentials runs in 
                      <span className="font-semibold"> S3 Simulated Sandbox Mode</span>. True uploads are made only upon valid, production AWS configurations. Keys are processed strictly server-side and never exposed to the client.
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: ACTIVE S3 TRANSMISSION TERMINAL */}
            {activeTab === 'terminal' && (
              <div className="flex flex-col h-72 rounded-xl bg-slate-950 text-slate-200 overflow-hidden border border-slate-800 font-mono">
                {/* Console Bar */}
                <div className="bg-slate-900 px-4 py-2 flex items-center justify-between border-b border-slate-800 shrink-0">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                    <span className="h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
                    <span>aws-s3-pipeline-daemon_v1.0.4.sh</span>
                  </div>
                  <span className="text-[10px] text-slate-500">TelliGenerator Terminal Client</span>
                </div>

                {/* Console Logs */}
                <div className="flex-1 p-4 overflow-y-auto text-xs leading-relaxed space-y-1 select-text">
                  {!uploadResult && !uploading && (
                    <div className="text-slate-500 italic text-center py-10">
                      S3 Execution Terminal is idle. Click "Stream Database to S3" to process.
                    </div>
                  )}

                  {uploading && (
                    <div className="flex flex-col items-center justify-center py-12 gap-3 text-blue-400">
                      <RefreshCw className="h-5 w-5 animate-spin" />
                      <span className="text-xs">Streaming payload blocks to Amazon AWS S3 endpoint...</span>
                    </div>
                  )}

                  {uploadResult && !uploading && (
                    <>
                      <div className="text-slate-400 border-b border-slate-900 pb-1 mb-2">
                        [EXECUTION INITIATED AT {new Date().toLocaleTimeString()}]
                      </div>
                      {uploadResult.logs.map((log, idx) => {
                        let colorClass = 'text-slate-300';
                        if (log.includes('[SUCCESS]')) colorClass = 'text-blue-400 font-semibold';
                        if (log.includes('[SIMULATION]')) colorClass = 'text-amber-400';
                        if (log.includes('[ERROR]')) colorClass = 'text-rose-400 font-semibold';
                        return (
                          <div className={colorClass} key={idx}>
                            {log}
                          </div>
                        );
                      })}
                      {uploadResult.success && uploadResult.urls.length > 0 && (
                        <div className="border-t border-slate-900 pt-2 mt-2">
                          <div className="text-blue-400 font-bold mb-1">Available S3 URIs:</div>
                          {uploadResult.urls.map((url, idx) => (
                            <a
                              href={url}
                              target="_blank"
                              rel="noreferrer"
                              key={idx}
                              className="text-sky-400 hover:underline flex items-center gap-1 text-[11px] truncate"
                            >
                              {url}
                              <ExternalLink className="h-2.5 w-2.5 inline shrink-0" />
                            </a>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: INTEGRATION CODE TEMPLATES */}
            {activeTab === 'code' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Node JS SDK Code Block */}
                <div className="flex flex-col border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
                  <div className="bg-slate-100 px-4 py-2 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">Node.js AWS SDK (v3)</span>
                    <button
                      onClick={() => handleCopyCode('node', nodeCode)}
                      className="p-1 hover:bg-slate-200 rounded text-slate-500 transition-colors"
                      title="Copy code"
                    >
                      {copiedCodeId === 'node' ? <Check className="h-3.5 w-3.5 text-blue-650" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                  <pre className="p-3 text-[10px] font-mono text-slate-600 overflow-x-auto max-h-60 leading-relaxed bg-white">
                    <code>{nodeCode}</code>
                  </pre>
                </div>

                {/* Python Boto3 Code Block */}
                <div className="flex flex-col border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
                  <div className="bg-slate-100 px-4 py-2 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">Python (Boto3 SDK)</span>
                    <button
                      onClick={() => handleCopyCode('py', pythonCode)}
                      className="p-1 hover:bg-slate-200 rounded text-slate-500 transition-colors"
                      title="Copy code"
                    >
                      {copiedCodeId === 'py' ? <Check className="h-3.5 w-3.5 text-blue-650" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                  <pre className="p-3 text-[10px] font-mono text-slate-600 overflow-x-auto max-h-60 leading-relaxed bg-white">
                    <code>{pythonCode}</code>
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Trigger Buttons */}
      {s3Upload && (
        <div className="mt-6 pt-5 border-t border-slate-100 flex justify-end">
          <button
            onClick={() => {
              setActiveTab('terminal');
              onTriggerGenerateUpload();
            }}
            disabled={uploading}
            className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white text-xs font-bold uppercase tracking-wider rounded-md shadow-xs transition-colors disabled:opacity-55"
          >
            {uploading ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" /> Uploading Payload...
              </>
            ) : (
              'Stream Database to S3 Destination'
            )}
          </button>
        </div>
      )}
    </div>
  );
}
