import { useQuery } from '@tanstack/react-query'
import { cvKeys, getMyCvs } from '@/entities/cv/cv'

export function useMyCvsData() {
  const { data: cvs = [], isLoading, refetch } = useQuery({ queryKey: cvKeys.mineLibrary(), queryFn: getMyCvs })

  return {
    builderCvs: cvs.filter((cv) => cv.cv_type === 'builder'),
    uploadedCvs: cvs.filter((cv) => cv.cv_type === 'uploaded'),
    loading: isLoading,
    refresh: refetch,
  }
}
