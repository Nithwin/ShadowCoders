'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Loader2, Zap, CheckCircle2, AlertTriangle } from 'lucide-react';
import { api } from '@/lib/api';
import { toast } from 'sonner';
import { PageTitle } from '@/components/ui/page-title';

/**
 * Bulk question generator that populates the adaptive pool across all
 * difficulty levels for a topic.
 *
 * @returns The question generation page.
 */
export default function GenerationPage() {
  const [topic, setTopic] = useState('');
  const [count, setCount] = useState(5);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  const handleGenerate = async () => {
    if (!topic) return toast.error('Please enter a topic');

    setLoading(true);
    setResult(null);
    try {
      const res = await api.post('/generation/pool/bulk', {
        topic,
        count: Number(count),
        difficulties: ['EASY', 'MEDIUM', 'HARD'],
      });

      setResult(res.data.details);
      toast.success('Generation completed!');
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Generation failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto p-6 max-w-3xl space-y-8">
      <div className="flex items-center gap-3">
        <Zap className="w-8 h-8 text-info" />
        <div>
          <PageTitle>Question Generator</PageTitle>
          <p className="text-muted-foreground">
            Bulk generate unique coding questions using AI to populate the adaptive pool.
          </p>
        </div>
      </div>

      <div className="grid gap-6 p-6 border rounded-xl bg-card shadow-sm">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">Topic</label>
            <Input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Binary Trees, Graph Algorithms, SQL Joins"
              className="text-lg"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Questions per Difficulty Level</label>
            <Input
              type="number"
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              min={1}
              max={20}
              className="max-w-[200px]"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Generating {count} Easy, {count} Medium, and {count} Hard questions. Total:{' '}
              {count * 3} questions.
            </p>
          </div>

          <Button
            onClick={handleGenerate}
            disabled={loading || !topic}
            className="w-full h-12 text-lg gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 transition-all"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Generating Questions via AI...
              </>
            ) : (
              <>
                <Zap className="w-5 h-5" />
                Generate Question Pool
              </>
            )}
          </Button>
        </div>
      </div>

      {result && (
        <div className="animate-in fade-in slide-in-from-bottom-4 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 bg-primary/10 border border-primary/20 rounded-lg flex items-center gap-3">
              <CheckCircle2 className="w-8 h-8 text-primary" />
              <div>
                <p className="text-sm text-primary font-medium">Successfully Generated</p>
                <p className="text-2xl font-bold text-primary">{result.success}</p>
              </div>
            </div>
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-3">
              <AlertTriangle className="w-8 h-8 text-red-600" />
              <div>
                <p className="text-sm text-red-800 font-medium">Failed</p>
                <p className="text-2xl font-bold text-red-700">{result.failed}</p>
              </div>
            </div>
          </div>

          {result.errors && result.errors.length > 0 && (
            <div className="p-4 border rounded-lg bg-muted text-sm space-y-2">
              <p className="font-semibold text-foreground">Error Log:</p>
              <ul className="list-disc pl-5 text-red-600 font-mono">
                {result.errors.map((e: string, i: number) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
