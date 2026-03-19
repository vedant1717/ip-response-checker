'use client';

import { useState, useRef } from 'react';
import Papa from 'papaparse';
import { UploadCloud, Play, Download, AlertCircle, CheckCircle, XCircle, Loader2 } from 'lucide-react';

interface RowData {
  ip: string;
  port: string;
  status: 'Pending' | 'Checking' | 'Timeout' | 'Error' | number;
}

export default function Home() {
  const [data, setData] = useState<RowData[]>([]);
  const [isChecking, setIsChecking] = useState(false);
  const [progress, setProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const parsedData: RowData[] = [];
        results.data.forEach((row: any) => {
          // Normalize column names by trimming spaces and converting to lowercase for robust matching
          const keys = Object.keys(row);
          const ipKey = keys.find((k) => k.toLowerCase().trim() === 'ip');
          const portKey = keys.find((k) => k.toLowerCase().trim().includes('port'));

          if (ipKey && portKey) {
            const ip = row[ipKey]?.trim();
            const portStr = row[portKey]?.trim();
            if (ip && portStr) {
              // Sometimes ports might be comma separated, but let's assume one row per IP-port pair for simplicity,
              // or handle space/comma separated ports
              const ports = portStr.split(/[\s,]+/).filter(Boolean);
              ports.forEach((p: string) => {
                parsedData.push({ ip, port: p, status: 'Pending' });
              });
            }
          }
        });
        setData(parsedData);
        setProgress(0);
      },
    });
  };

  const startChecking = async () => {
    if (data.length === 0 || isChecking) return;
    setIsChecking(true);
    setProgress(0);

    const updatedData = [...data];

    for (let i = 0; i < updatedData.length; i++) {
      updatedData[i].status = 'Checking';
      setData([...updatedData]);

      try {
        const res = await fetch('/api/check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ip: updatedData[i].ip, port: updatedData[i].port }),
        });

        const result = await res.json();
        updatedData[i].status = result.status;
      } catch (err) {
        updatedData[i].status = 'Error';
      }

      setData([...updatedData]);
      setProgress(((i + 1) / updatedData.length) * 100);
    }

    setIsChecking(false);
  };

  const exportCSV = () => {
    if (data.length === 0) return;
    const csv = Papa.unparse(data);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'ip_reachability_results.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getStatusIcon = (status: RowData['status']) => {
    if (status === 'Pending') return <AlertCircle className="w-5 h-5 text-gray-400" />;
    if (status === 'Checking') return <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />;
    if (typeof status === 'number' && status >= 200 && status < 300) return <CheckCircle className="w-5 h-5 text-green-500" />;
    if (status === 'Timeout' || status === 'Error' || (typeof status === 'number' && status >= 500)) return <XCircle className="w-5 h-5 text-red-500" />;
    return <AlertCircle className="w-5 h-5 text-yellow-500" />; // 4xx errors
  };

  const getStatusBadgeClass = (status: RowData['status']) => {
    if (status === 'Pending') return 'bg-gray-100 text-gray-700 border-gray-200';
    if (status === 'Checking') return 'bg-blue-100 text-blue-700 border-blue-200';
    if (typeof status === 'number' && status >= 200 && status < 300) return 'bg-green-100 text-green-700 border-green-200';
    if (status === 'Timeout' || status === 'Error' || (typeof status === 'number' && status >= 500)) return 'bg-red-100 text-red-700 border-red-200';
    return 'bg-yellow-100 text-yellow-700 border-yellow-200';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-slate-100 p-8 font-sans selection:bg-blue-500/30">
      <div className="max-w-5xl mx-auto space-y-8">

        {/* Header */}
        <header className="text-center space-y-4 py-8">
          <div className="inline-flex justify-center items-center p-3 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-500 shadow-xl shadow-blue-500/20 mb-4">
            <UploadCloud size={32} className="text-white" />
          </div>
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">
            IP Response Checker
          </h1>
          <p className="text-slate-400 max-w-2xl mx-auto text-lg">
            Upload your CSV to verify HTTPS reachability across IPs and ports.
          </p>
        </header>

        {/* Main Interface Content */}
        <main className="bg-slate-800/50 backdrop-blur-xl border border-slate-700 shadow-2xl rounded-3xl p-6 md:p-8 space-y-8">

          {/* Controls Area */}
          <div className="flex flex-col md:flex-row gap-4 justify-between items-center">

            <div className="flex-1 w-full relative">
              <input
                type="file"
                accept=".csv"
                ref={fileInputRef}
                onChange={handleFileUpload}
                className="hidden"
                id="csv-upload"
              />
              <label
                htmlFor="csv-upload"
                className="flex items-center justify-center gap-3 w-full border-2 border-dashed border-slate-600 bg-slate-800/50 hover:bg-slate-700/50 transition-colors w-full p-6 py-8 rounded-2xl cursor-pointer group"
              >
                <UploadCloud className="w-8 h-8 text-slate-400 group-hover:text-blue-400 transition-colors" />
                <div className="space-y-1 text-center md:text-left">
                  <span className="block font-medium text-slate-300 group-hover:text-white transition-colors">
                    Upload CSV File
                  </span>
                  <span className="block text-sm text-slate-500">
                    Must contain 'IP' and 'Open Ports' columns
                  </span>
                </div>
              </label>
            </div>

            <div className="flex flex-col w-full md:w-auto gap-4 shrink-0">
              <button
                onClick={startChecking}
                disabled={data.length === 0 || isChecking}
                className={`flex items-center justify-center gap-2 px-8 py-4 rounded-xl font-bold transition-all shadow-lg ${data.length === 0 || isChecking
                    ? 'bg-slate-700 text-slate-500 cursor-not-allowed border outline-none'
                    : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-blue-500/25 hover:shadow-blue-500/40 transform hover:-translate-y-0.5'
                  }`}
              >
                {isChecking ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5 fill-current" />}
                {isChecking ? `Checking (${Math.round(progress)}%)` : 'Start Checking'}
              </button>

              <button
                onClick={exportCSV}
                disabled={data.length === 0}
                className={`flex items-center justify-center gap-2 px-8 py-4 rounded-xl font-bold transition-all border outline-none ${data.length === 0
                    ? 'border-slate-700 text-slate-500 cursor-not-allowed'
                    : 'border-slate-600 text-slate-300 hover:bg-slate-700 hover:text-white bg-slate-800'
                  }`}
              >
                <Download className="w-5 h-5" />
                Export CSV
              </button>
            </div>

          </div>

          {/* Progress Bar */}
          {isChecking && (
            <div className="w-full h-2 bg-slate-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-300 ease-out"
                style={{ width: `${progress}%` }}
              ></div>
            </div>
          )}

          {/* Data Table */}
          {data.length > 0 && (
            <div className="border border-slate-700 rounded-2xl overflow-hidden shadow-inner bg-slate-900/50">
              <div className="max-h-[500px] overflow-y-auto custom-scrollbar">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 bg-slate-800/95 backdrop-blur-sm z-10 text-slate-400 font-semibold text-sm uppercase tracking-wider border-b border-slate-700">
                    <tr>
                      <th className="px-6 py-4">IP Address</th>
                      <th className="px-6 py-4">Port</th>
                      <th className="px-6 py-4">Status Code</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {data.map((row, idx) => (
                      <tr
                        key={idx}
                        className="hover:bg-slate-800/50 transition-colors group"
                      >
                        <td className="px-6 py-4 font-mono text-sm text-slate-300 group-hover:text-white">
                          {row.ip}
                        </td>
                        <td className="px-6 py-4 font-mono text-sm text-slate-400">
                          {row.port}
                        </td>
                        <td className="px-6 py-4">
                          <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-sm font-medium ${getStatusBadgeClass(row.status)}`}>
                            {getStatusIcon(row.status)}
                            {row.status}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {data.length === 0 && (
            <div className="text-center py-12 text-slate-500 border-2 border-dashed border-slate-700/50 rounded-2xl">
              No data loaded. Upload a CSV to get started.
            </div>
          )}

        </main>
      </div>
    </div>
  );
}
