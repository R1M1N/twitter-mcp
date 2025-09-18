import axios from 'axios';

export class OllamaService {
  private baseUrl: string;

  constructor(baseUrl: string = 'http://localhost:11434') {
    this.baseUrl = baseUrl;
  }

  async generateTweet(topic: string, options: {
    tone?: 'casual' | 'professional' | 'humorous' | 'inspirational' | 'educational';
    hashtags?: number;
    includeEmojis?: boolean;
    maxLength?: number;
  } = {}): Promise<string> {
    try {
      const {
        tone = 'casual',
        hashtags = 2,
        includeEmojis = true,
        maxLength = 280
      } = options;

      const prompt = `
        Generate a tweet about "${topic}" with the following requirements:
        - Tone: ${tone}
        - Include ${hashtags} relevant hashtags
        - ${includeEmojis ? 'Include relevant emojis' : 'Do not include emojis'}
        - Maximum length: ${maxLength} characters
        
        Return only the tweet text without any additional explanation.
      `;

      const response = await axios.post(`${this.baseUrl}/api/generate`, {
        model: 'llama2',
        prompt,
        stream: false
      });

      return response.data.response.trim();
    } catch (error: any) {
      console.error('Ollama generation failed:', error);
      throw new Error(`Failed to generate tweet: ${error.message}`);
    }
  }

  async generateHashtags(topic: string, count: number = 3): Promise<string[]> {
    try {
      const prompt = `
        Generate ${count} relevant hashtags for a tweet about "${topic}".
        Return only the hashtags as a comma-separated list without any additional explanation.
        Do not include the # symbol, just the words.
      `;

      const response = await axios.post(`${this.baseUrl}/api/generate`, {
        model: 'llama2',
        prompt,
        stream: false
      });

      const hashtagsText = response.data.response.trim();
      return hashtagsText.split(',').map((tag: string) => tag.trim());
    } catch (error: any) {
      console.error('Ollama hashtag generation failed:', error);
      throw new Error(`Failed to generate hashtags: ${error.message}`);
    }
  }

  async improveContent(content: string, targetAudience?: string): Promise<string> {
    try {
      let prompt = `
        Improve the following content to make it more engaging and effective:
        "${content}"
      `;

      if (targetAudience) {
        prompt += `\n\nThe target audience is: ${targetAudience}`;
      }

      prompt += `\n\nReturn only the improved content without any additional explanation.`;

      const response = await axios.post(`${this.baseUrl}/api/generate`, {
        model: 'llama2',
        prompt,
        stream: false
      });

      return response.data.response.trim();
    } catch (error: any) {
      console.error('Ollama content improvement failed:', error);
      throw new Error(`Failed to improve content: ${error.message}`);
    }
  }
}