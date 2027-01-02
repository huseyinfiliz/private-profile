<?php

namespace huseyinfiliz\PrivateProfile\Api;

use Flarum\User\User;
use huseyinfiliz\PrivateProfile\VisibilityResolver;

class UserPrivacyRedactor
{
    private const REDACTED_ATTRIBUTES = [
        'joinTime',
        'discussionCount',
        'commentCount',
        'lastSeenAt',
        'bio',
        'bioHtml',
        'badgeCount',
        'primaryBadgeName',
        'primaryBadgeIcon',
        'bestAnswerCount',
        'leaderboardPoints',
        'votes',
        'followingCount',
        'followerCount',
        'likesReceived',
        'socialButtons',
        'masqueradeAnswers',
    ];

    // Keep `groups` intact so user group badges remain visible.
    private const REDACTED_RELATIONSHIPS = [
        'traderStats',
        'userBadges',
        'followedUsers',
        'followedBy',
    ];

    public function __construct(protected VisibilityResolver $visibility)
    {
    }

    public function redact(array $body, User $actor, PrivacyUsers $users = new PrivacyUsers()): array
    {
        if (! $this->visibility->shouldRedactUsers()) {
            return $body;
        }

        $collection = array_is_list($body['data']);
        $primary = $collection ? $body['data'] : [$body['data']];
        $ids = [];
        foreach (array_merge($primary, $body['included'] ?? []) as $resource) {
            if (is_array($resource) && ($resource['type'] ?? '') === 'users' && isset($resource['id'])) {
                $ids[$resource['id']] = true;
            }
        }
        if (! $ids) {
            return $body;
        }

        $owners = $users->resolve(array_keys($ids));
        $denied = [];
        foreach (array_keys($ids) as $id) {
            if (isset($owners[$id]) && $this->visibility->hidesUserCardFor($owners[$id], $actor)) {
                $denied[$id] = true;
            }
        }
        if (! $denied) {
            return $body;
        }

        $redactResources = function (array $resources) use ($denied): array {
            foreach ($resources as $index => $resource) {
                if (! is_array($resource) || ($resource['type'] ?? '') !== 'users' || ! isset($denied[$resource['id'] ?? ''])) {
                    continue;
                }
                if (isset($resource['attributes']) && is_array($resource['attributes'])) {
                    foreach (self::REDACTED_ATTRIBUTES as $attribute) {
                        unset($resources[$index]['attributes'][$attribute]);
                    }
                }
                if (isset($resource['relationships']) && is_array($resource['relationships'])) {
                    foreach (self::REDACTED_RELATIONSHIPS as $relationship) {
                        unset($resources[$index]['relationships'][$relationship]);
                    }
                    if ($resources[$index]['relationships'] === []) {
                        unset($resources[$index]['relationships']);
                    }
                }
            }

            return $resources;
        };

        $primary = $redactResources($primary);
        $body['data'] = $collection ? $primary : $primary[0];
        if (isset($body['included']) && is_array($body['included'])) {
            $body['included'] = $redactResources($body['included']);
        }

        return $body;
    }
}
