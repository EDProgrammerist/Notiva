import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  type S3ClientConfig,
} from '@aws-sdk/client-s3'

export function createObjectStorage(config: S3ClientConfig, bucket: string) {
  const client = new S3Client(config)

  return {
    async checkBucket() {
      await client.send(new HeadBucketCommand({ Bucket: bucket }))
    },
    async putObject(key: string, body: Uint8Array, contentType: string) {
      await client.send(new PutObjectCommand({
        Bucket: bucket, Key: key, Body: body, ContentType: contentType,
      }))
    },
    async readObject(key: string) {
      const result = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }))
      if (!result.Body) throw new Error('Object storage returned an empty response body.')
      return result.Body.transformToByteArray()
    },
    async deleteObject(key: string) {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }))
    },
    async objectExists(key: string) {
      try {
        await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }))
        return true
      } catch (error) {
        if (error instanceof Error && (error.name === 'NotFound' || error.name === 'NoSuchKey')) return false
        throw error
      }
    },
    close() {
      client.destroy()
    },
  }
}

export type ObjectStorage = ReturnType<typeof createObjectStorage>
