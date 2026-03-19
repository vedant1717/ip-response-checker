import { NextResponse } from 'next/server';
import https from 'https';

// We will use native https module wrapped in a Promise to have full control over timeouts and SSL checking
export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { ip, port } = body;

        if (!ip || !port) {
            return NextResponse.json({ error: 'IP and port are required' }, { status: 400 });
        }

        const targetUrl = `https://${ip}:${port}`;

        return new Promise<NextResponse>((resolve) => {
            const req = https.request(
                targetUrl,
                {
                    method: 'GET',
                    rejectUnauthorized: false, // Bypass self-signed certs
                    timeout: 5000, // 5 seconds timeout
                },
                (res) => {
                    resolve(NextResponse.json({ status: res.statusCode, url: targetUrl }));
                }
            );

            req.on('timeout', () => {
                req.destroy();
                resolve(NextResponse.json({ error: 'Timeout', status: 'Timeout', url: targetUrl }));
            });

            req.on('error', (err: any) => {
                // Log the error for debugging, but return it gracefully
                console.error(`Request to ${targetUrl} failed:`, err.message);
                resolve(NextResponse.json({ error: err.message, status: 'Error', url: targetUrl }));
            });

            req.end();
        });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
