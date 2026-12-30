import type { FC } from 'react';

import { useNavigate } from 'react-router';

import { LazyRatingPage } from '../../config/lazyPages';
import { APP_PATHS } from '../../config/paths';

export const RatingRoute: FC = () => {
  const navigate = useNavigate();
  const handlePlayOnline = () => {
    navigate(APP_PATHS.onlineLobby);
  };

  return <LazyRatingPage onPlayOnline={handlePlayOnline} />;
};
